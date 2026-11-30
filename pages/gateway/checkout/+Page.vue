<!--
  支付中转页面
  路径: pages/gateway/checkout/+Page.vue
  
  功能：
  1. 验证token
  2. 获取真实支付URL
  3. 自动跳转到MotionPay支付页面
  4. 确保Referrer是B网站域名
-->

<template>
  <div class="checkout-container">
    <div v-if="loading" class="loading-box">
      <div class="spinner"></div>
      <p class="message">{{ message }}</p>
      <p class="tip">请勿关闭此页面</p>
    </div>
    
    <div v-if="error" class="error-box">
      <div class="error-icon">⚠️</div>
      <h2>支付请求失败</h2>
      <p class="error-message">{{ error }}</p>
      <button @click="goBack" class="back-button">返回</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { usePageContext } from 'vike-vue/usePageContext'

const pageContext = usePageContext()
const token = pageContext.urlParsed.search.token as string

const loading = ref(true)
const message = ref('正在加载支付信息...')
const error = ref('')

onMounted(async () => {
  if (!token) {
    error.value = '无效的支付请求：缺少token参数'
    loading.value = false
    return
  }
  
  try {
    message.value = '正在验证支付请求...'
    
    // 验证token并获取支付URL
    const response = await fetch('/api/gateway/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    })
    
    const data = await response.json()
    
    if (!response.ok || !data.success) {
      error.value = data.error || '支付请求验证失败'
      loading.value = false
      return
    }
    
    if (!data.payment_url) {
      error.value = '支付链接获取失败'
      loading.value = false
      return
    }
    
    // 延迟1秒后跳转，让用户看到加载动画
    message.value = '正在跳转到支付页面...'
    
    setTimeout(() => {
      // 跳转到MotionPay支付页面
      // 此时Referrer是B网站的域名
      window.location.href = data.payment_url
    }, 1000)
    
  } catch (err) {
    console.error('支付请求失败:', err)
    error.value = '网络错误，请稍后重试'
    loading.value = false
  }
})

function goBack() {
  window.history.back()
}
</script>

<style scoped>
.checkout-container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.loading-box,
.error-box {
  background: white;
  border-radius: 16px;
  padding: 48px 64px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  text-align: center;
  max-width: 400px;
}

.spinner {
  border: 4px solid #f3f3f3;
  border-top: 4px solid #667eea;
  border-radius: 50%;
  width: 50px;
  height: 50px;
  animation: spin 1s linear infinite;
  margin: 0 auto 24px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.message {
  font-size: 18px;
  color: #333;
  margin: 0 0 12px 0;
  font-weight: 500;
}

.tip {
  font-size: 14px;
  color: #999;
  margin: 0;
}

.error-box {
  padding: 48px 64px;
}

.error-icon {
  font-size: 56px;
  margin-bottom: 16px;
}

.error-box h2 {
  font-size: 24px;
  color: #333;
  margin: 0 0 16px 0;
}

.error-message {
  font-size: 16px;
  color: #666;
  margin: 0 0 24px 0;
  line-height: 1.6;
}

.back-button {
  background: #667eea;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 12px 32px;
  font-size: 16px;
  cursor: pointer;
  transition: background 0.3s;
}

.back-button:hover {
  background: #5568d3;
}

.back-button:active {
  transform: scale(0.98);
}
</style>
