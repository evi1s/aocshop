<!--
  商户管理后台
  路径: pages/admin/merchants/+Page.vue
  
  功能：
  1. 查看所有外部商户
  2. 添加新商户（自动生成API Key和Secret）
  3. 编辑商户信息
  4. 启用/禁用商户
  5. 查看商户订单统计
-->

<template>
  <div class="merchants-page">
    <div class="page-header">
      <h1>外部商户管理</h1>
      <button @click="showAddDialog = true" class="btn-primary">
        + 添加商户
      </button>
    </div>
    
    <div v-if="loading" class="loading">加载中...</div>
    
    <div v-else class="merchants-container">
      <table class="merchants-table">
        <thead>
          <tr>
            <th>商户名称</th>
            <th>API Key</th>
            <th>状态</th>
            <th>订单数</th>
            <th>创建时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="merchant in merchants" :key="merchant.id">
            <td>
              <strong>{{ merchant.name }}</strong>
            </td>
            <td>
              <div class="api-key-cell">
                <code>{{ maskApiKey(merchant.apiKey) }}</code>
                <button @click="copyToClipboard(merchant.apiKey)" class="btn-copy" title="复制完整Key">
                  📋
                </button>
              </div>
            </td>
            <td>
              <span :class="['status-badge', merchant.status]">
                {{ merchant.status === 'active' ? '正常' : '禁用' }}
              </span>
            </td>
            <td>{{ merchant._count?.orders || 0 }}</td>
            <td>{{ formatDate(merchant.createdAt) }}</td>
            <td>
              <div class="action-buttons">
                <button @click="viewMerchant(merchant)" class="btn-action" title="查看详情">
                  👁️
                </button>
                <button @click="toggleStatus(merchant)" class="btn-action" :title="merchant.status === 'active' ? '禁用' : '启用'">
                  {{ merchant.status === 'active' ? '🚫' : '✅' }}
                </button>
                <button @click="deleteMerchant(merchant)" class="btn-action" title="删除">
                  🗑️
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      
      <div v-if="merchants.length === 0" class="empty-state">
        <p>暂无商户，点击右上角添加第一个商户</p>
      </div>
    </div>
    
    <!-- 添加商户对话框 -->
    <div v-if="showAddDialog" class="modal-overlay" @click="showAddDialog = false">
      <div class="modal-content" @click.stop>
        <h2>添加外部商户</h2>
        <form @submit.prevent="createMerchant">
          <div class="form-group">
            <label>商户名称 *</label>
            <input 
              v-model="newMerchant.name" 
              type="text"
              placeholder="例如：萤火商城" 
              required 
            />
          </div>
          
          <div class="form-group">
            <label>默认回调地址（可选）</label>
            <input 
              v-model="newMerchant.notifyUrl" 
              type="url"
              placeholder="https://your-site.com/api/payment/notify" 
            />
            <small>如果每次支付都传入notifyUrl，可留空</small>
          </div>
          
          <div class="form-actions">
            <button type="button" @click="showAddDialog = false" class="btn-secondary">
              取消
            </button>
            <button type="submit" class="btn-primary" :disabled="creating">
              {{ creating ? '创建中...' : '创建商户' }}
            </button>
          </div>
        </form>
      </div>
    </div>
    
    <!-- 商户详情对话框 -->
    <div v-if="selectedMerchant" class="modal-overlay" @click="selectedMerchant = null">
      <div class="modal-content modal-large" @click.stop>
        <h2>商户详情</h2>
        
        <div class="merchant-details">
          <div class="detail-row">
            <label>商户名称：</label>
            <span>{{ selectedMerchant.name }}</span>
          </div>
          
          <div class="detail-row">
            <label>API Key：</label>
            <div class="key-display">
              <code>{{ selectedMerchant.apiKey }}</code>
              <button @click="copyToClipboard(selectedMerchant.apiKey)" class="btn-copy">复制</button>
            </div>
          </div>
          
          <div class="detail-row">
            <label>API Secret：</label>
            <div class="key-display">
              <code>{{ selectedMerchant.apiSecret }}</code>
              <button @click="copyToClipboard(selectedMerchant.apiSecret)" class="btn-copy">复制</button>
            </div>
          </div>
          
          <div class="detail-row">
            <label>默认回调地址：</label>
            <span>{{ selectedMerchant.notifyUrl || '未设置' }}</span>
          </div>
          
          <div class="detail-row">
            <label>状态：</label>
            <span :class="['status-badge', selectedMerchant.status]">
              {{ selectedMerchant.status === 'active' ? '正常' : '禁用' }}
            </span>
          </div>
          
          <div class="detail-row">
            <label>创建时间：</label>
            <span>{{ formatDate(selectedMerchant.createdAt) }}</span>
          </div>
        </div>
        
        <div class="integration-guide">
          <h3>集成指南</h3>
          <p>将以下信息提供给商户接入方：</p>
          <pre><code>API网关地址：{{ getGatewayUrl() }}
API Key：{{ selectedMerchant.apiKey }}
API Secret：{{ selectedMerchant.apiSecret }}

支付回调格式：MD5签名
文档：查看完整集成文档</code></pre>
        </div>
        
        <div class="form-actions">
          <button @click="selectedMerchant = null" class="btn-primary">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

interface Merchant {
  id: string
  name: string
  apiKey: string
  apiSecret: string
  notifyUrl?: string
  status: string
  createdAt: string
  _count?: { orders: number }
}

const loading = ref(true)
const merchants = ref<Merchant[]>([])
const showAddDialog = ref(false)
const creating = ref(false)
const selectedMerchant = ref<Merchant | null>(null)

const newMerchant = ref({
  name: '',
  notifyUrl: ''
})

onMounted(async () => {
  await loadMerchants()
})

async function loadMerchants() {
  try {
    loading.value = true
    const response = await fetch('/api/admin/merchants')
    if (response.ok) {
      merchants.value = await response.json()
    }
  } catch (error) {
    console.error('加载商户列表失败:', error)
    alert('加载失败，请刷新重试')
  } finally {
    loading.value = false
  }
}

async function createMerchant() {
  if (!newMerchant.value.name.trim()) {
    alert('请输入商户名称')
    return
  }
  
  try {
    creating.value = true
    const response = await fetch('/api/admin/merchants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMerchant.value)
    })
    
    if (response.ok) {
      const created = await response.json()
      
      // 显示详情对话框，让管理员复制API Key和Secret
      selectedMerchant.value = created
      showAddDialog.value = false
      
      // 重置表单
      newMerchant.value = { name: '', notifyUrl: '' }
      
      // 刷新列表
      await loadMerchants()
      
      alert('商户创建成功！请复制API Key和API Secret提供给商户')
    } else {
      const error = await response.json()
      alert(error.error || '创建失败')
    }
  } catch (error) {
    console.error('创建商户失败:', error)
    alert('创建失败，请重试')
  } finally {
    creating.value = false
  }
}

function viewMerchant(merchant: Merchant) {
  selectedMerchant.value = merchant
}

async function toggleStatus(merchant: Merchant) {
  const newStatus = merchant.status === 'active' ? 'disabled' : 'active'
  const action = newStatus === 'active' ? '启用' : '禁用'
  
  if (!confirm(`确定要${action}商户"${merchant.name}"吗？`)) {
    return
  }
  
  try {
    const response = await fetch(`/api/admin/merchants/${merchant.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    })
    
    if (response.ok) {
      await loadMerchants()
      alert(`${action}成功`)
    } else {
      alert(`${action}失败`)
    }
  } catch (error) {
    console.error('更新状态失败:', error)
    alert('操作失败')
  }
}

async function deleteMerchant(merchant: Merchant) {
  if (!confirm(`确定要删除商户"${merchant.name}"吗？此操作不可恢复！`)) {
    return
  }
  
  try {
    const response = await fetch(`/api/admin/merchants/${merchant.id}`, {
      method: 'DELETE'
    })
    
    if (response.ok) {
      await loadMerchants()
      alert('删除成功')
    } else {
      alert('删除失败')
    }
  } catch (error) {
    console.error('删除商户失败:', error)
    alert('删除失败')
  }
}

function maskApiKey(key: string): string {
  if (key.length <= 16) return key
  return key.substring(0, 8) + '...' + key.substring(key.length - 8)
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    alert('已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    prompt('请手动复制:', text)
  }
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleString('zh-CN')
}

function getGatewayUrl(): string {
  return window.location.origin + '/api/gateway'
}
</script>

<style scoped>
.merchants-page {
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.page-header h1 {
  margin: 0;
  font-size: 28px;
  color: #333;
}

.merchants-table {
  width: 100%;
  background: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.merchants-table th,
.merchants-table td {
  padding: 16px;
  text-align: left;
}

.merchants-table thead {
  background: #f5f5f5;
}

.merchants-table th {
  font-weight: 600;
  color: #1a1a1a;
}

.merchants-table tbody tr:hover {
  background: #fafafa;
}

.api-key-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.api-key-cell code {
  flex: 1;
  background: #f5f5f5;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.status-badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
}

.status-badge.active {
  background: #d4edda;
  color: #155724;
}

.status-badge.disabled {
  background: #f8d7da;
  color: #721c24;
}

.action-buttons {
  display: flex;
  gap: 8px;
}

.btn-action {
  padding: 6px 12px;
  border: none;
  background: #f0f0f0;
  border-radius: 4px;
  cursor: pointer;
  font-size: 16px;
}

.btn-action:hover {
  background: #e0e0e0;
}

.btn-primary {
  padding: 10px 20px;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
}

.btn-primary:hover {
  background: #5568d3;
}

.btn-primary:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.btn-secondary {
  padding: 10px 20px;
  background: #f0f0f0;
  color: #333;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.btn-copy {
  padding: 4px 8px;
  background: #667eea;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  padding: 32px;
  max-width: 500px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-large {
  max-width: 700px;
}

.modal-content h2 {
  margin: 0 0 24px 0;
  font-size: 24px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: #333;
}

.form-group input {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 14px;
}

.form-group small {
  display: block;
  margin-top: 4px;
  color: #999;
  font-size: 12px;
}

.form-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 24px;
}

.merchant-details {
  margin-bottom: 24px;
}

.detail-row {
  display: flex;
  margin-bottom: 16px;
  align-items: center;
}

.detail-row label {
  flex: 0 0 120px;
  font-weight: 500;
  color: #666;
}

.detail-row span,
.detail-row code {
  flex: 1;
}

.key-display {
  flex: 1;
  display: flex;
  gap: 8px;
  align-items: center;
}

.key-display code {
  flex: 1;
  background: #f5f5f5;
  padding: 8px;
  border-radius: 4px;
  font-size: 12px;
  word-break: break-all;
}

.integration-guide {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 24px;
}

.integration-guide h3 {
  margin: 0 0 12px 0;
  font-size: 16px;
}

.integration-guide pre {
  background: #2d2d2d;
  color: #f8f8f2;
  padding: 16px;
  border-radius: 6px;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: #999;
}

.loading {
  text-align: center;
  padding: 60px 20px;
  color: #666;
}
</style>
