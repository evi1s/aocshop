<template>
  <div class="space-y-4">
    <label class="flex flex-col gap-1.5">
      <span class="label-text font-medium">API 地址</span>
      <input v-model="modelValue.baseUrl" class="input input-bordered w-full" placeholder="https://motionpay.net" />
      <p class="text-xs text-base-content/60">MotionPay API 地址，默认为 https://motionpay.net，通常无需修改。</p>
    </label>
    <div class="grid gap-4 md:grid-cols-2">
      <label class="flex flex-col gap-1.5">
        <span class="label-text font-medium">商户 ID (pid)</span>
        <input v-model="modelValue.pid" class="input input-bordered w-full" placeholder="10001" />
        <p class="text-xs text-base-content/60">在 MotionPay 后台获取的商户 ID（pid）。</p>
      </label>
      <label class="flex flex-col gap-1.5">
        <span class="label-text font-medium">商户密钥 (key)</span>
        <SecretInput v-model="modelValue.key" />
        <p class="text-xs text-base-content/60">在 MotionPay 后台获取的商户密钥（key），用于签名验证。</p>
      </label>
    </div>
    <fieldset class="space-y-2">
      <legend class="label-text font-medium">前台支付渠道</legend>
      <div class="flex flex-wrap gap-4">
        <label v-for="channel in MOTIONPAY_CHANNEL_OPTIONS" :key="channel.value" class="label cursor-pointer gap-2">
          <input v-model="modelValue.motionpayChannels" type="checkbox" class="checkbox checkbox-primary checkbox-sm" :value="channel.value" />
          <span class="label-text">{{ channel.label }}</span>
        </label>
      </div>
      <p class="text-xs text-base-content/60">仅勾选网关实际支持的渠道；启用MotionPay时至少选择一项。</p>
    </fieldset>
    <div class="alert alert-info">
      <span class="text-sm">
        <strong>提示：</strong>配置完成后，系统会自动使用 <code>/api/payments/motionpay/notify</code> 作为异步回调地址。
        请确保在 MotionPay 后台配置相同的回调地址。
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import SecretInput from "../../../../components/SecretInput.vue";
import { MOTIONPAY_CHANNEL_OPTIONS } from "../../../../modules/payment/motionpay-channels";
defineProps<{ modelValue: Record<string, any> }>();
</script>
