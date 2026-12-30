import { useState } from 'react'
import { ChevronDown, Search, Server } from 'lucide-react'
import { hosts, type Host } from './hosts'

export function HostList({ selected, onSelect }: { selected: Host; onSelect: (host: Host) => void }) {
  const [query, setQuery] = useState('')
  const matches = hosts.filter(host =>
    [host.name, host.ip, host.group].some(value => value.includes(query.trim().toLowerCase()))
  )

  return (
    <div className="host-list">
      <label className="search">
        <Search size={15} />
        <input type="search" aria-label="搜索主机" placeholder="搜索主机 / IP" value={query}
          onChange={event => setQuery(event.target.value)} />
      </label>
      {!matches.length && <p>没有匹配的主机</p>}
      {[...new Set(matches.map(host => host.group))].map(group => (
        <details key={group} open>
          <summary><ChevronDown size={14} />{group}</summary>
          {matches.filter(host => host.group === group).map(host => (
            <button key={host.name} aria-pressed={selected === host} onClick={() => onSelect(host)}>
              <Server size={17} />
              <span>{host.name}<small>{host.ip}</small></span>
            </button>
          ))}
        </details>
      ))}
    </div>
  )
}
