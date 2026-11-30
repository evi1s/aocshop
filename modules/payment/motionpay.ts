/**
 * MotionPay 支付适配�?
 * 适配 edgeKey 支付网关系统
 */

import type { PaymentProviderAdapter, CreatePaymentInput, VerifyNotifyResult } from './provider'
import { createHash } from 'node:crypto'

export interface MotionPayConfig {
  pid: string        // 商户ID
  key: string        // 商户密钥
  gateway: string    // 支付网关地址，默�?https://motionpay.net
}

/**
 * 创建 MotionPay 适配�?
 */
export function createMotionPayAdapter(config: MotionPayConfig): PaymentProviderAdapter {
  const { pid, key, gateway = 'https://motionpay.net' } = config

  return {
    async createPayment(input: CreatePaymentInput) {
      const { orderNo, amount, subject, notifyUrl, returnUrl, channel } = input

      // 构建支付参数
      const params: Record<string, string> = {
        pid,
        type: mapPaymentType(channel),
        out_trade_no: orderNo,
        notify_url: notifyUrl,
        return_url: returnUrl || notifyUrl,
        name: subject.substring(0, 127), // 限制127字节
        money: amount.toFixed(2),
        param: '',
        sign_type: 'MD5'
      }

      // 生成签名
      params.sign = generateSign(params, key)

      // 返回支付URL（使用页面跳转方式）
      const payUrl = `${gateway}/submit.php?${buildQueryString(params)}`

      return {
        payUrl,
        paymentOrderNo: orderNo
      }
    },

    async verifyNotify(payload: Record<string, any>): Promise<VerifyNotifyResult> {
      const { 
        pid: notifyPid, 
        trade_no, 
        out_trade_no, 
        type,
        name,
        money, 
        trade_status,
        param,
        sign,
        sign_type 
      } = payload

      // 验证商户ID
      if (notifyPid !== pid) {
        throw new Error('商户ID不匹�?)
      }

      // 验证签名
      const params = { ...payload }
      delete params.sign
      delete params.sign_type

      const expectedSign = generateSign(params, key)
      if (sign !== expectedSign) {
        throw new Error('签名验证失败')
      }

      // 验证支付状�?
      if (trade_status !== 'TRADE_SUCCESS') {
        throw new Error(`支付状态异�? ${trade_status}`)
      }

      return {
        orderNo: out_trade_no,
        amount: parseFloat(money),
        status: 'paid',
        raw: payload
      }
    }
  }
}

/**
 * 生成MD5签名
 * 算法�?
 * 1. 参数按ASCII码排�?
 * 2. 拼接�?a=b&c=d&e=f 格式
 * 3. 末尾追加商户密钥
 * 4. MD5加密，转小写
 */
function generateSign(params: Record<string, string>, key: string): string {
  // 过滤空值和sign字段
  const filteredParams: Record<string, string> = {}
  for (const [k, v] of Object.entries(params)) {
    if (v && v !== '' && v !== '0' && k !== 'sign' && k !== 'sign_type') {
      filteredParams[k] = v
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
 * 构建URL查询字符�?
 */
function buildQueryString(params: Record<string, string>): string {
  return Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')
}

/**
 * 映射支付方式
 */
function mapPaymentType(channel?: string): string {
  const map: Record<string, string> = {
    'alipay': 'alipay',
    'wechat': 'wxpay',
    'wxpay': 'wxpay',
    'usdt': 'usdt'
  }
  return map[channel || ''] || 'alipay'
}
