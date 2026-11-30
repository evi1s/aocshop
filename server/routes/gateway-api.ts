/**
 * 外部商户支付网关API
 * 提供给A网站等外部商户调�?
 */

import { Hono } from 'hono'
import type { Context } from 'hono'
import { createHash, randomBytes } from 'node:crypto'

// 类型定义（实际使用时需要导入Prisma类型�?
interface DB {
  merchant: any
  externalOrder: any
  paymentToken: any
  paymentConfig: any
}

interface Env {
  DB: DB
}

export function registerGatewayApiRoutes(app: Hono<{ Bindings: Env }>) {
  
  /**
   * 创建支付订单
   * POST /api/gateway/create
   */
  app.post('/api/gateway/create', async (c: Context) => {
    try {
      // 1. 验证API密钥
      const apiKey = c.req.header('X-API-KEY')
      if (!apiKey) {
        return c.json({ success: false, error: 'Missing API key' }, 401)
      }
      
      const merchant = await c.env.DB.merchant.findUnique({
        where: { apiKey }
      })
      
      if (!merchant || merchant.status !== 'active') {
        return c.json({ success: false, error: 'Invalid or inactive merchant' }, 401)
      }
      
      // 2. 解析请求参数
      const body = await c.req.json()
      const { 
        orderNo, 
        amount, 
        productName, 
        notifyUrl, 
        returnUrl,
        paymentChannel = 'alipay',
        clientIp 
      } = body
      
      // 3. 参数校验
      if (!orderNo || !amount || !productName || !notifyUrl || !returnUrl) {
        return c.json({ 
          success: false, 
          error: 'Missing required parameters: orderNo, amount, productName, notifyUrl, returnUrl' 
        }, 400)
      }
      
      // 检查订单是否已存在
      const existingOrder = await c.env.DB.externalOrder.findFirst({
        where: {
          merchantId: merchant.id,
          merchantOrderNo: orderNo
        }
      })
      
      if (existingOrder) {
        // 如果订单已支付，直接返回
        if (existingOrder.status === 'paid') {
          return c.json({
            success: false,
            error: 'Order already paid'
          }, 400)
        }
        // 如果订单未支付且未过期，返回原支付链�?
        if (existingOrder.status === 'pending' && new Date(existingOrder.expiredAt) > new Date()) {
          const token = await generatePaymentToken(c.env.DB, existingOrder.gatewayOrderNo)
          const baseUrl = new URL(c.req.url).origin
          return c.json({
            success: true,
            checkout_url: `${baseUrl}/gateway/checkout?token=${token}`,
            gateway_order_no: existingOrder.gatewayOrderNo,
            message: 'Existing order returned'
          })
        }
      }
      
      // 4. 生成网关订单�?
      const gatewayOrderNo = generateOrderNo()
      
      // 5. 获取MotionPay配置
      const paymentConfig = await c.env.DB.paymentConfig.findFirst({
        where: { provider: 'motionpay' }
      })
      
      if (!paymentConfig || !paymentConfig.config?.pid || !paymentConfig.config?.key) {
        return c.json({ 
          success: false, 
          error: 'MotionPay not configured' 
        }, 500)
      }
      
      // 6. 创建外部订单记录
      const externalOrder = await c.env.DB.externalOrder.create({
        data: {
          merchantId: merchant.id,
          merchantOrderNo: orderNo,
          gatewayOrderNo,
          amount: parseFloat(amount),
          productName,
          paymentChannel,
          notifyUrl,
          returnUrl,
          clientIp,
          status: 'pending',
          expiredAt: new Date(Date.now() + 15 * 60 * 1000) // 15分钟过期
        }
      })
      
      // 7. 构建MotionPay支付参数
      const motionpayParams = {
        pid: paymentConfig.config.pid,
        type: mapPaymentChannel(paymentChannel),
        out_trade_no: gatewayOrderNo,
        notify_url: `${new URL(c.req.url).origin}/api/gateway/motionpay/notify`,
        return_url: `${new URL(c.req.url).origin}/gateway/return?order=${gatewayOrderNo}`,
        name: productName.substring(0, 127),
        money: parseFloat(amount).toFixed(2),
        param: JSON.stringify({ merchantId: merchant.id, merchantOrderNo: orderNo }),
        sign_type: 'MD5'
      }
      
      // 8. 生成MotionPay签名
      motionpayParams.sign = generateMotionPaySign(motionpayParams, paymentConfig.config.key)
      
      // 9. 生成支付URL
      const gateway = paymentConfig.config.gateway || 'https://motionpay.net'
      const paymentUrl = `${gateway}/submit.php?${buildQueryString(motionpayParams)}`
      
      // 10. 生成一次性Token
      const token = await generatePaymentToken(c.env.DB, gatewayOrderNo, paymentUrl)
      
      // 11. 返回B网站的中转页地址
      const baseUrl = new URL(c.req.url).origin
      return c.json({
        success: true,
        checkout_url: `${baseUrl}/gateway/checkout?token=${token}`,
        gateway_order_no: gatewayOrderNo
      })
      
    } catch (error) {
      console.error('Gateway create payment error:', error)
      return c.json({ 
        success: false, 
        error: error.message || 'Internal server error' 
      }, 500)
    }
  })
  
  /**
   * 验证支付Token
   * POST /api/gateway/verify
   */
  app.post('/api/gateway/verify', async (c: Context) => {
    try {
      const { token } = await c.req.json()
      
      if (!token) {
        return c.json({ success: false, error: 'Missing token' }, 400)
      }
      
      const paymentToken = await c.env.DB.paymentToken.findUnique({
        where: { token }
      })
      
      if (!paymentToken) {
        return c.json({ success: false, error: 'Invalid token' }, 404)
      }
      
      if (paymentToken.used) {
        return c.json({ success: false, error: 'Token already used' }, 400)
      }
      
      if (new Date(paymentToken.expireAt) < new Date()) {
        return c.json({ success: false, error: 'Token expired' }, 400)
      }
      
      // 标记token已使�?
      await c.env.DB.paymentToken.update({
        where: { id: paymentToken.id },
        data: { used: true }
      })
      
      return c.json({
        success: true,
        payment_url: paymentToken.paymentUrl,
        gateway_order_no: paymentToken.gatewayOrderNo
      })
      
    } catch (error) {
      console.error('Gateway verify token error:', error)
      return c.json({ success: false, error: 'Internal server error' }, 500)
    }
  })
  
  /**
   * 查询订单状�?
   * POST /api/gateway/query
   */
  app.post('/api/gateway/query', async (c: Context) => {
    try {
      const apiKey = c.req.header('X-API-KEY')
      if (!apiKey) {
        return c.json({ success: false, error: 'Missing API key' }, 401)
      }
      
      const merchant = await c.env.DB.merchant.findUnique({
        where: { apiKey }
      })
      
      if (!merchant) {
        return c.json({ success: false, error: 'Invalid API key' }, 401)
      }
      
      const { merchantOrderNo } = await c.req.json()
      
      if (!merchantOrderNo) {
        return c.json({ success: false, error: 'Missing merchantOrderNo' }, 400)
      }
      
      const order = await c.env.DB.externalOrder.findFirst({
        where: {
          merchantId: merchant.id,
          merchantOrderNo
        }
      })
      
      if (!order) {
        return c.json({ success: false, error: 'Order not found' }, 404)
      }
      
      return c.json({
        success: true,
        merchant_order_no: order.merchantOrderNo,
        gateway_order_no: order.gatewayOrderNo,
        amount: order.amount,
        status: order.status,
        payment_channel: order.paymentChannel,
        created_at: order.createdAt,
        paid_at: order.paidAt
      })
      
    } catch (error) {
      console.error('Gateway query error:', error)
      return c.json({ success: false, error: 'Internal server error' }, 500)
    }
  })
  
  /**
   * MotionPay支付回调
   * GET /api/gateway/motionpay/notify
   */
  app.get('/api/gateway/motionpay/notify', async (c: Context) => {
    try {
      const params = c.req.query()
      
      // 获取MotionPay配置
      const paymentConfig = await c.env.DB.paymentConfig.findFirst({
        where: { provider: 'motionpay' }
      })
      
      if (!paymentConfig) {
        return c.text('fail')
      }
      
      // 验证签名
      const { sign, sign_type, ...verifyParams } = params
      const expectedSign = generateMotionPaySign(verifyParams, paymentConfig.config.key)
      
      if (sign !== expectedSign) {
        console.error('MotionPay notify signature mismatch')
        return c.text('fail')
      }
      
      // 验证支付状�?
      if (params.trade_status !== 'TRADE_SUCCESS') {
        console.log('MotionPay notify: payment not success', params.trade_status)
        return c.text('success') // 仍返回success，避免重复通知
      }
      
      // 查找订单
      const order = await c.env.DB.externalOrder.findUnique({
        where: { gatewayOrderNo: params.out_trade_no },
        include: { merchant: true }
      })
      
      if (!order) {
        console.error('MotionPay notify: order not found', params.out_trade_no)
        return c.text('fail')
      }
      
      // 防止重复处理
      if (order.status === 'paid') {
        return c.text('success')
      }
      
      // 验证金额
      if (Math.abs(parseFloat(params.money) - order.amount) > 0.01) {
        console.error('MotionPay notify: amount mismatch')
        return c.text('fail')
      }
      
      // 更新订单状�?
      await c.env.DB.externalOrder.update({
        where: { id: order.id },
        data: {
          status: 'paid',
          paymentOrderNo: params.trade_no,
          paidAt: new Date()
        }
      })
      
      // 异步通知商户（不阻塞响应�?
      c.executionCtx.waitUntil(notifyMerchant(order, params, c.env.DB))
      
      return c.text('success')
      
    } catch (error) {
      console.error('MotionPay notify error:', error)
      return c.text('fail')
    }
  })
  
  /**
   * 支付成功返回页面
   * GET /gateway/return
   */
  app.get('/gateway/return', async (c: Context) => {
    try {
      const gatewayOrderNo = c.req.query('order')
      
      if (!gatewayOrderNo) {
        return c.html('<h1>订单号缺�?/h1>')
      }
      
      const order = await c.env.DB.externalOrder.findUnique({
        where: { gatewayOrderNo }
      })
      
      if (!order) {
        return c.html('<h1>订单不存�?/h1>')
      }
      
      // 重定向到商户的return_url
      const returnUrl = new URL(order.returnUrl)
      returnUrl.searchParams.append('order_no', order.merchantOrderNo)
      returnUrl.searchParams.append('status', order.status)
      
      return c.redirect(returnUrl.toString())
      
    } catch (error) {
      console.error('Gateway return error:', error)
      return c.html('<h1>系统错误</h1>')
    }
  })
}

/**
 * 生成订单�?
 */
function generateOrderNo(): string {
  const timestamp = Date.now()
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0')
  return `GW${timestamp}${random}`
}

/**
 * 生成支付Token
 */
async function generatePaymentToken(
  db: DB, 
  gatewayOrderNo: string, 
  paymentUrl?: string
): Promise<string> {
  const token = randomBytes(32).toString('hex')
  
  await db.paymentToken.create({
    data: {
      token,
      gatewayOrderNo,
      paymentUrl: paymentUrl || '',
      expireAt: new Date(Date.now() + 5 * 60 * 1000), // 5分钟过期
      used: false
    }
  })
  
  return token
}

/**
 * 生成MotionPay签名
 */
function generateMotionPaySign(params: Record<string, any>, key: string): string {
  // 过滤空�?
  const filteredParams: Record<string, string> = {}
  for (const [k, v] of Object.entries(params)) {
    if (v && v !== '' && v !== '0' && k !== 'sign' && k !== 'sign_type') {
      filteredParams[k] = String(v)
    }
  }
  
  // 按ASCII码排�?
  const sortedKeys = Object.keys(filteredParams).sort()
  
  // 拼接字符�?
  const signString = sortedKeys
    .map(k => `${k}=${filteredParams[k]}`)
    .join('&') + key
  
  // MD5加密
  return createHash('md5').update(signString, 'utf-8').digest('hex').toLowerCase()
}

/**
 * 构建查询字符�?
 */
function buildQueryString(params: Record<string, any>): string {
  return Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')
}

/**
 * 映射支付渠道
 */
function mapPaymentChannel(channel: string): string {
  const map: Record<string, string> = {
    'alipay': 'alipay',
    'wechat': 'wxpay',
    'wxpay': 'wxpay',
    'usdt': 'usdt'
  }
  return map[channel] || 'alipay'
}

/**
 * 通知商户
 */
async function notifyMerchant(order: any, paymentData: any, db: DB) {
  const maxRetries = 5
  let retryCount = 0
  
  while (retryCount < maxRetries) {
    try {
      // 生成签名
      const notifyParams = {
        merchant_order_no: order.merchantOrderNo,
        gateway_order_no: order.gatewayOrderNo,
        amount: order.amount.toFixed(2),
        status: order.status,
        payment_order_no: order.paymentOrderNo,
        paid_at: order.paidAt?.toISOString()
      }
      
      const signature = generateMerchantSignature(notifyParams, order.merchant.apiSecret)
      
      // 发送通知
      const response = await fetch(order.notifyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...notifyParams,
          signature
        })
      })
      
      const responseText = await response.text()
      
      // 更新通知状�?
      await db.externalOrder.update({
        where: { id: order.id },
        data: {
          notifyStatus: responseText.toLowerCase().includes('success') ? 'success' : 'failed',
          notifyCount: order.notifyCount + 1,
          lastNotifyAt: new Date()
        }
      })
      
      if (responseText.toLowerCase().includes('success')) {
        console.log(`Merchant notify success: ${order.merchantOrderNo}`)
        break
      } else {
        console.log(`Merchant notify failed, retry ${retryCount + 1}/${maxRetries}`)
        retryCount++
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000))
      }
      
    } catch (error) {
      console.error(`Merchant notify error (attempt ${retryCount + 1}):`, error)
      retryCount++
      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000))
      }
    }
  }
}

/**
 * 生成商户签名
 */
function generateMerchantSignature(params: Record<string, any>, apiSecret: string): string {
  // 按ASCII码排�?
  const sortedKeys = Object.keys(params).sort()
  
  // 拼接字符�?
  const signString = sortedKeys
    .map(k => `${k}=${params[k]}`)
    .join('&') + apiSecret
  
  // MD5加密
  return createHash('md5').update(signString, 'utf-8').digest('hex').toLowerCase()
}
