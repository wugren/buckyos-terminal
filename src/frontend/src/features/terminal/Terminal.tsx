import { SquareTerminal } from 'lucide-react'
import type { Host } from '../hosts/hosts'

export function Terminal({ host }: { host: Host }) {
  return (
    <section className="terminal" aria-label="终端预览">
      <div className="bar">
        <span className="session"><SquareTerminal size={16} />{host.name}</span>
        <small>示例会话</small>
      </div>
      <div className="screen">
        <div className="comment"># 终端预览 · 尚未建立 SSH 连接</div>
        <div><b>$</b> ssh {host.user}@{host.ip}</div>
        <p>目标主机　{host.name}<br />所属分组　{host.group}</p>
        <div><b>{host.user}@{host.name}</b>:<em>~</em>$ <span className="cursor" /></div>
      </div>
    </section>
  )
}
