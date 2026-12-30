import { useEffect, useState } from 'react'
import { Folder, Monitor, PanelRight, RefreshCw, Terminal as Prompt } from 'lucide-react'
import { isServerOnline } from './api/health'
import { Assistant } from './features/ai/Assistant'
import { HostList } from './features/hosts/HostList'
import { hosts } from './features/hosts/hosts'
import { FilePanel } from './features/sftp/FilePanel'
import { Terminal } from './features/terminal/Terminal'

function ServerStatus() {
  const [status, setStatus] = useState<'pending' | 'online' | 'offline'>('pending')
  useEffect(() => {
    if (status !== 'pending') return
    const controller = new AbortController()
    isServerOnline(controller.signal)
      .then(ok => setStatus(ok ? 'online' : 'offline'))
      .catch(() => { if (!controller.signal.aborted) setStatus('offline') })
    return () => controller.abort()
  }, [status])

  return (
    <button className={'status ' + status} onClick={() => setStatus('pending')}
      title="重新检查本地 HTTP 服务" disabled={status === 'pending'}>
      <i />
      <span role="status">{{ pending: '正在连接', online: '本地服务在线', offline: '本地服务离线' }[status]}</span>
      <RefreshCw size={13} />
    </button>
  )
}

export default function App() {
  const [host, setHost] = useState(hosts[0])
  const [files, setFiles] = useState(false)
  const [showAI, setShowAI] = useState(true)

  return (
    <>
      <header>
        <Prompt className="logo" aria-hidden="true" />
        <h1>BuckyOS Terminal</h1>
        <ServerStatus />
        <button aria-label="显示 AI 助手" aria-pressed={showAI} onClick={() => setShowAI(!showAI)}>
          <PanelRight size={18} />
        </button>
      </header>
      <main>
        <aside className="sidebar">
          <nav className="bar" aria-label="侧栏">
            <button aria-pressed={!files} onClick={() => setFiles(false)}><Monitor size={15} />主机</button>
            <button aria-pressed={files} onClick={() => setFiles(true)}><Folder size={15} />SFTP</button>
          </nav>
          {files ? <FilePanel host={host} /> : <HostList selected={host} onSelect={setHost} />}
        </aside>
        <Terminal host={host} />
        {showAI && <Assistant hostName={host.name} />}
      </main>
    </>
  )
}
