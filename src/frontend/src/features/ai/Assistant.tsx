import { Sparkles } from 'lucide-react'

export function Assistant({ hostName }: { hostName: string }) {
  return (
    <aside className="assistant">
      <h2 className="bar"><Sparkles size={17} />AI 助手</h2>
      <div className="notice">
        <Sparkles size={24} />
        <strong>当前会话 · {hostName}</strong>
        <p>尚未接入 AI 服务。此会话不会发送数据或执行命令。</p>
      </div>
    </aside>
  )
}
