/**
 * 商户管理后台API
 * 仅供管理员使�?
 */

import { Hono } from 'hono'
import type { Context } from 'hono'
import { createHash, randomBytes } from 'node:crypto'

interface Env {
  DB: any
}

export function registerMerchantAdminRoutes(app: Hono<{ Bindings: Env }>) {
  
  /**
   * 获取所有商户列�?
   * GET /api/admin/merchants
   */
  app.get('/api/admin/merchants', async (c: Context) => {
    try {
      // TODO: 添加管理员权限验�?
      
      const merchants = await c.env.DB.merchant.findMany({
        include: {
          _count: {
            select: { orders: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      })
      
      return c.json(merchants)
      
    } catch (error) {
      console.error('Get merchants error:', error)
      return c.json({ error: 'Internal server error' }, 500)
    }
  })
  
  /**
   * 创建新商�?
   * POST /api/admin/merchants
   */
  app.post('/api/admin/merchants', async (c: Context) => {
    try {
      // TODO: 添加管理员权限验�?
      
      const { name, notifyUrl } = await c.req.json()
      
      if (!name || !name.trim()) {
        return c.json({ error: 'Merchant name is required' }, 400)
      }
      
      // 生成API Key和Secret
      const apiKey = 'mk_' + randomBytes(24).toString('hex')
      const apiSecret = randomBytes(32).toString('hex')
      
      const merchant = await c.env.DB.merchant.create({
        data: {
          name: name.trim(),
          apiKey,
          apiSecret,
          notifyUrl: notifyUrl || null,
          status: 'active'
        }
      })
      
      return c.json(merchant)
      
    } catch (error) {
      console.error('Create merchant error:', error)
      return c.json({ error: 'Internal server error' }, 500)
    }
  })
  
  /**
   * 更新商户状�?
   * PATCH /api/admin/merchants/:id
   */
  app.patch('/api/admin/merchants/:id', async (c: Context) => {
    try {
      // TODO: 添加管理员权限验�?
      
      const id = c.req.param('id')
      const { status, name, notifyUrl } = await c.req.json()
      
      const updateData: any = {}
      if (status) updateData.status = status
      if (name) updateData.name = name
      if (notifyUrl !== undefined) updateData.notifyUrl = notifyUrl
      
      const merchant = await c.env.DB.merchant.update({
        where: { id },
        data: updateData
      })
      
      return c.json(merchant)
      
    } catch (error) {
      console.error('Update merchant error:', error)
      return c.json({ error: 'Internal server error' }, 500)
    }
  })
  
  /**
   * 删除商户
   * DELETE /api/admin/merchants/:id
   */
  app.delete('/api/admin/merchants/:id', async (c: Context) => {
    try {
      // TODO: 添加管理员权限验�?
      
      const id = c.req.param('id')
      
      // 检查是否有未完成的订单
      const pendingOrders = await c.env.DB.externalOrder.count({
        where: {
          merchantId: id,
          status: 'pending'
        }
      })
      
      if (pendingOrders > 0) {
        return c.json({ 
          error: `Cannot delete merchant with ${pendingOrders} pending orders` 
        }, 400)
      }
      
      await c.env.DB.merchant.delete({
        where: { id }
      })
      
      return c.json({ success: true })
      
    } catch (error) {
      console.error('Delete merchant error:', error)
      return c.json({ error: 'Internal server error' }, 500)
    }
  })
  
  /**
   * 获取商户订单列表
   * GET /api/admin/merchants/:id/orders
   */
  app.get('/api/admin/merchants/:id/orders', async (c: Context) => {
    try {
      // TODO: 添加管理员权限验�?
      
      const id = c.req.param('id')
      const page = parseInt(c.req.query('page') || '1')
      const limit = parseInt(c.req.query('limit') || '20')
      const skip = (page - 1) * limit
      
      const [orders, total] = await Promise.all([
        c.env.DB.externalOrder.findMany({
          where: { merchantId: id },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        c.env.DB.externalOrder.count({
          where: { merchantId: id }
        })
      ])
      
      return c.json({
        orders,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      })
      
    } catch (error) {
      console.error('Get merchant orders error:', error)
      return c.json({ error: 'Internal server error' }, 500)
    }
  })
  
  /**
   * 获取商户统计数据
   * GET /api/admin/merchants/:id/stats
   */
  app.get('/api/admin/merchants/:id/stats', async (c: Context) => {
    try {
      // TODO: 添加管理员权限验�?
      
      const id = c.req.param('id')
      
      const [
        totalOrders,
        paidOrders,
        todayOrders,
        totalAmount
      ] = await Promise.all([
        c.env.DB.externalOrder.count({
          where: { merchantId: id }
        }),
        c.env.DB.externalOrder.count({
          where: { merchantId: id, status: 'paid' }
        }),
        c.env.DB.externalOrder.count({
          where: {
            merchantId: id,
            createdAt: {
              gte: new Date(new Date().setHours(0, 0, 0, 0))
            }
          }
        }),
        c.env.DB.externalOrder.aggregate({
          where: { merchantId: id, status: 'paid' },
          _sum: { amount: true }
        })
      ])
      
      return c.json({
        totalOrders,
        paidOrders,
        todayOrders,
        totalAmount: totalAmount._sum.amount || 0
      })
      
    } catch (error) {
      console.error('Get merchant stats error:', error)
      return c.json({ error: 'Internal server error' }, 500)
    }
  })
}
