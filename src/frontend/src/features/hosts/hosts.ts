// Display-only examples from the offline prototype.
export const hosts = [
  { name: 'prod-web-01', ip: '10.0.12.31', user: 'deploy', group: '生产环境' },
  { name: 'prod-db-01', ip: '10.0.12.42', user: 'dba', group: '生产环境' },
  { name: 'stage-api-02', ip: '10.0.20.17', user: 'deploy', group: '测试环境' },
  { name: 'stage-worker-01', ip: '10.0.20.23', user: 'deploy', group: '测试环境' },
  { name: 'edge-hk-01', ip: '172.16.8.10', user: 'root', group: '边缘节点' },
  { name: 'edge-sg-02', ip: '172.16.8.22', user: 'root', group: '边缘节点' },
]

export type Host = (typeof hosts)[number]
