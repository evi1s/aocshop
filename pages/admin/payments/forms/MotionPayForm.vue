<template>
  <div class="space-y-4">
    <label class="flex flex-col gap-1.5">
      <span class="label-text font-medium">API 地址</span>
      <input v-model="modelValue.baseUrl" class="input input-bordered w-full" placeholder="https://motionpay.net" />
      <p class="text-xs text-base-content/60">MotionPay API 地址，默认为 https://motionpay.net，通常无需修改。</p>
    </label>
    <label class="flex flex-col gap-1.5">
      <span class="label-text font-medium">商户 ID (pid)</span>
      <input v-model="modelValue.pid" class="input input-bordered w-full" placeholder="10001" />
      <p class="text-xs text-base-content/60">在 MotionPay 后台获取的商户 ID（pid），用于标识您的商户账号。</p>
    </label>
    <label class="flex flex-col gap-1.5">
      <span class="label-text font-medium">商户密钥 (key)</span>
      <input v-model="modelValue.key" type="password" class="input input-bordered w-full font-mono" placeholder="请输入商户密钥" />
      <p class="text-xs text-base-content/60">
        在 MotionPay 后台获取的商户密钥（key），用于签名验证。请妥善保管，不要泄露给他人。
      </p>
    </label>
    <div class="alert alert-info">
      <span class="text-sm">
        <strong>提示：</strong>配置完成后，系统会自动使用 <code>/api/payments/motionpay/notify</code> 作为异步回调地址。
        请确保在 MotionPay 后台配置相同的回调地址。
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ modelValue: Record<string, any> }>();
</script>
