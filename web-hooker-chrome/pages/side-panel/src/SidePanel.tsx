import '@src/SidePanel.css';
import { useEffect, useState } from 'react';
import { withErrorBoundary, withSuspense } from '@extension/shared';
import { ErrorDisplay, LoadingSpinner } from '@extension/ui';

import { Collapse, Button, Input, message } from 'antd';

const tabMap = new Map();

function SidePanel() {
  const [url, setUrl] = useState('');
  const [tabs, setTabs] = useState([]);

  const openTab = async () => {
    if (!url) return message.error('请输入 URL');

    try {
      const tab = await chrome.tabs.create({ url, active: true });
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
    } catch (e) {
      console.error(e);
      message.error('打开标签页失败');
    }
  };

  const sendMsg = async (item, ditem) => {
    console.log('发送——————', item);
    // chrome.tabs.sendMessage(tabId, { type: 'from-side-panel', payload: 'hello from side panel' }, res => {
    //   if (chrome.runtime.lastError) {
    //     message.error('发送失败: ' + chrome.runtime.lastError.message);
    //   } else {
    //     message.success('已发送');
    //   }
    // });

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
        console.log('响应结果: ', result);
      },
    );
  };

  // 拦截xhr
  useEffect(() => {
    const handle = (msg, sender) => {
      if (msg?.type === 'xhr-intercept-response') {
        console.log('Content -> SidePanel:', msg.payload);
        if (tabMap.has(msg.tabId)) {
          const record = tabMap.get(msg.tabId);
          record.datas = [...record.datas, msg.payload];
          setTabs(prev => {
            return prev.map(item => {
              return item.tabId === msg.tabId ? record : item;
            });
          });
        }
      }
    };
    chrome.runtime.onMessage.addListener(handle);
    return () => {
      chrome.runtime.onMessage.removeListener(handle);
    };
  }, []);

  return (
    <div className="space-y-4 p-4">
      <div className="flex space-x-2">
        <Input placeholder="输入 URL..." value={url} onChange={e => setUrl(e.target.value)} />
        <Button type="primary" onClick={openTab}>
          打开
        </Button>
      </div>

      <Collapse accordion>
        {tabs.map((item, i) => (
          <Collapse.Panel header={item.origin} key={i}>
            <div className="space-y-2">
              <div>Source ID: {item.tabId}</div>

              {item.datas && item.datas.length
                ? item.datas.map(ditem => {
                    return (
                      <div>
                        {' '}
                        {ditem.url} <Button onClick={() => sendMsg(item, ditem)}>发送消息</Button>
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
