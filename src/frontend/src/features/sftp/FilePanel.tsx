import { FolderLock } from 'lucide-react'
import type { Host } from '../hosts/hosts'

export function FilePanel({ host }: { host: Host }) {
  return (
    <div className="notice">
      <FolderLock size={24} />
      <strong>{host.name}</strong>
      <p>示例主机未连接，暂时无法浏览远程文件。</p>
    </div>
  )
}
