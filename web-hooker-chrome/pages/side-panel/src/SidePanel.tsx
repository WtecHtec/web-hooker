import '@src/SidePanel.css';
import { useCallback, useEffect, useState } from 'react';
import { sleep, withErrorBoundary, withSuspense } from '@extension/shared';
import { ErrorDisplay, LoadingSpinner } from '@extension/ui';

import { Collapse, Button, Input, message, Space } from 'antd';
import { useMyWebSocket } from './hooks/useMyWebSocket';

const tabMap = new Map();

function deepMerge(target: any, source: any) {
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key] || typeof target[key] !== 'object') {
        target[key] = {};
      }
      deepMerge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

function isStaticResource(url: string) {
  return /\.(js|css|png|jpg|jpeg|gif|svg|woff|woff2|ttf|map)/.test(url);
}

function SidePanel() {
  const [wsUrl, setWsUrl] = useState('ws://localhost:3000'); // 默认地址
  const [connectUrl, setConnectUrl] = useState(wsUrl); // 实际连接的 URL
  const { sendMessage, latestMessage, readyState } = useMyWebSocket(connectUrl);

  const [url, setUrl] = useState('');
  const [tabs, setTabs] = useState([]);


  const handleOpenTab = async (url: string) => {
    if (!url) return message.error('请输入 URL');
    try {
      const tab = await chrome.tabs.create({ url, active: false });
      const record = {
        url,
        origin: new URL(url).origin,
        datas: [],
        tabId: tab.id,
      };
      if (!tabMap.has(tab.id)) {
        tabMap.set(tab.id, record);
      }
      setTabs(prev => [...prev, record]);
      setUrl('');
      return tab.id
    } catch (e) {
      console.error(e);
      message.error('[sidepanel]打开标签页失败');
    }
  };
  
  const openTab = async () => {
    if (!url) return message.error('请输入 URL');
    handleOpenTab(url)
  };

  const sendMsg = async (item, ditem) => {
    console.log('[sidepanel]发送——————', item);
    // source_id \ option_url \ target_url \ body \ params

    chrome.runtime.sendMessage(
      {
        source: 'web-hooker-extension',
        type: 'fetch-request',
        from: 'sidepanel',
        to: 'backgroud',
        origin: item.origin,
        payload: {
          ...ditem,
          tabId: item.tabId,
        },
      },
      result => {
        console.log('[sidepanel] 响应结果: ', result);
      },
    );
  };

  const handleMessage = useCallback(async (latestMessage: any) => {
    if (latestMessage) {
      const { data } = latestMessage;
      try {
        const dataObj = JSON.parse(data);
        const { requestId, payload } = dataObj;
        const { url, optionurl, sourceid, method = 'GET', headers = {}, body = null, options, mode, targeturl } = payload || {};
        let tabId = Number(sourceid);
        if (mode === 'openpage') {
          tabId = await handleOpenTab(targeturl)  as number
        }
        if (tabMap.has(tabId)) {
          const apiData = tabMap.get(tabId);
          if ( ['intercept', 'openpage'].includes(mode)) {
            if (mode === 'openpage') {
              await sleep(1000)
            }
            chrome.runtime.sendMessage(
              {
                source: 'web-hooker-extension',
                type: 'workflow-request',
                from: 'sidepanel',
                to: 'backgroud',
                origin: apiData.origin,
                payload: {
                  ...payload,
                  tabId: apiData.tabId,
                },
              },
              result => {
                sendMessage(
                  JSON.stringify({
                    type: 'response',
                    requestId,
                    result,
                  }),
                );
                if (mode === 'openpage') {
                  console.log("[sidepanel] tabId---", tabId)
                  chrome.tabs.remove(tabId);
                }
              },
            );
          } else {
          
            // 获取当前的 method \ headers
            const option =
              apiData.datas.find(item => {
                if (optionurl) {
                  return item.url.indexOf(optionurl) > -1;
                } else {
                  return item.url === url;
                }
              }) || {};

            console.log('[sidepanel] option----', option);

            const newHeaders = deepMerge(option.headers || {}, headers);
           
            let newBody = option.body;
            if (option.body && body) {
              newBody = JSON.stringify(deepMerge(JSON.parse(option.body), body));
            }
            // 发起请求
            chrome.runtime.sendMessage(
              {
                source: 'web-hooker-extension',
                type: 'fetch-request',
                from: 'sidepanel',
                to: 'backgroud',
                origin: apiData.origin,
                payload: {
                  url,
                  method,
                  tabId: apiData.tabId,
                  headers: newHeaders,
                  body: newBody,
                  options,
                },
              },
              result => {
                sendMessage(
                  JSON.stringify({
                    type: 'response',
                    requestId,
                    result,
                  }),
                );
              },
            );
          }
        } else {
          console.log('[sidepanel] 没找到 tab', sourceid);
          sendMessage(
            JSON.stringify({
              type: 'response',
              requestId,
              code: '201',
              result: '没找到 tab',
            }),
          );
        }
      } catch (error) {
        console.error('[sidepanel] 处理异常 side panel:', error);
      }
    }
  }, [sendMessage]) 

  useEffect(() => {
    console.log('[sidepanel] latestMessage ----', latestMessage);
    handleMessage(latestMessage);
  }, [latestMessage, sendMessage]);

  // 拦截xhr
  useEffect(() => {
    const handle = (msg, sender) => {
      if (msg?.type === 'xhr-intercept-response') {
        console.log('[sidepanel] Content -> SidePanel:', msg.payload);
        if (tabMap.has(msg.tabId) && !isStaticResource(msg.payload.url)) {
          const record = tabMap.get(msg.tabId);
          record.datas = [msg.payload, ...record.datas];
          setTabs(prev => {
            return prev.map(item => {
              return item.tabId === msg.tabId ? record : item;
            });
          });
        }
      }
    };
    const handleRemoved = (tabId: number, removeInfo: chrome.tabs.TabRemoveInfo) => {
      if (tabMap.has(tabId)) {
        tabMap.delete(tabId);
      }
      setTabs(prev => prev.filter(tab => tab.tabId !== tabId));
    };

    chrome.tabs.onRemoved.addListener(handleRemoved);
    chrome.runtime.onMessage.addListener(handle);
    return () => {
      chrome.runtime.onMessage.removeListener(handle);
      chrome.tabs.onRemoved.removeListener(handleRemoved);
    };
  }, []);
  const connectWs = () => {
    setConnectUrl(wsUrl); // 设置新的 WS 地址，会重新连接
  };

  return (
    <div className="space-y-4 p-4">
      <Space style={{ marginBottom: 12 }}>
        <Input
          placeholder="输入 WS 地址"
          value={wsUrl}
          onChange={e => setWsUrl(e.target.value)}
          style={{ width: 250 }}
        />
        <Button onClick={connectWs}>连接 WS</Button>
      </Space>
      <div style={{ marginTop: 12 }}>
        WS 状态: {readyState === 0 ? '连接中' : readyState === 1 ? '已连接' : readyState === 2 ? '关闭中' : '已关闭'}
      </div>

      <div className="flex space-x-2">
        <Input placeholder="输入 URL..." value={url} onChange={e => setUrl(e.target.value)} />
        <Button type="primary" onClick={openTab}>
          打开
        </Button>
      </div>

      <Collapse accordion className={`${tabs.length ? 'visible' : 'hidden'}`}>
        {tabs.map((item, i) => (
          <Collapse.Panel header={item.origin} key={i}>
            <div className="space-y-2">
              <div>Source ID: {item.tabId}</div>
              {item.datas && item.datas.length
                ? item.datas.map(ditem => {
                    return (
                      <div>
                        {ditem.url}
                        <Button onClick={() => sendMsg(item, ditem)}>发送消息</Button>
                      </div>
                    );
                  })
                : null}
            </div>
          </Collapse.Panel>
        ))}
      </Collapse>
    </div>
  );
}

export default withErrorBoundary(withSuspense(SidePanel, <LoadingSpinner />), ErrorDisplay);
