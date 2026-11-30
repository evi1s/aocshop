export const MOTIONPAY_CHANNEL_OPTIONS = [
  { value: "alipay", label: "支付宝" },
  { value: "wxpay", label: "微信支付" },
  { value: "usdt", label: "USDT(数字货币)" },
] as const;

export type MotionPayChannel = (typeof MOTIONPAY_CHANNEL_OPTIONS)[number]["value"];

export const DEFAULT_MOTIONPAY_CHANNELS: MotionPayChannel[] = MOTIONPAY_CHANNEL_OPTIONS.map((channel) => channel.value);

export function isMotionPayChannel(value: unknown): value is MotionPayChannel {
  return MOTIONPAY_CHANNEL_OPTIONS.some((channel) => channel.value === value);
}

export function normalizeMotionPayChannels(value: unknown): MotionPayChannel[] {
  if (!Array.isArray(value)) {
    return [...DEFAULT_MOTIONPAY_CHANNELS];
  }

  return MOTIONPAY_CHANNEL_OPTIONS
    .map((channel) => channel.value)
    .filter((channel) => value.includes(channel));
}

export function resolveMotionPayChannel(enabledChannels: unknown, requestedChannel: unknown): MotionPayChannel | null {
  const channels = normalizeMotionPayChannels(enabledChannels);
  const requested = isMotionPayChannel(requestedChannel) ? requestedChannel : channels[0];
  return requested && channels.includes(requested) ? requested : null;
}
