import { useWebSocket } from 'ahooks';
import { useMemo } from 'react';

export function useMyWebSocket(wsUrl: string | null) {
  // 如果 wsUrl 为空，则不连接
  const { sendMessage, latestMessage, readyState } = useWebSocket(
    useMemo(() => wsUrl ?? "", [wsUrl]),
    {
      reconnectInterval: 3000, // 自动重连
      manual: !wsUrl,          // 没有地址则手动模式，不自动连接
    }
  );

  return { sendMessage, latestMessage, readyState };
}