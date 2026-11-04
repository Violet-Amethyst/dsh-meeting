(() => {
  try {
    window.__ModuleLoader__.load({
      id: 'dsh-meeting-mode',
      factory: (require) => {
        const module = { exports: {} }
        const exports = module.exports
        const react = require('react')
        const PANEL_ID = 'meeting'
        const TABS = [
          ['transcript', '转写'],
          ['notes', '笔记'],
          ['record', '记录'],
          ['talk', '对话'],
        ]

        function isMeeting(session) {
          const title = (session.title ?? '').trim()
          const cwd = session.cwd ?? ''
          return title.startsWith('会议') || cwd.includes('/.dsh/meetings')
        }

        function labelOf(session) {
          return (session?.title ?? '').trim() || '未命名会议'
        }

        function whenOf(session) {
          if (session?.updatedAt == null) return ''
          const date = new Date(session.updatedAt)
          if (Number.isNaN(date.getTime())) return ''
          return date.toLocaleString()
        }

        function MeetingIcon({ size }) {
          return react.createElement('svg', {
            width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
          }, react.createElement('path', {
            d: 'M3 6.5a5 5 0 0 1 10 0V9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5Z',
            stroke: 'currentColor', strokeWidth: '1.4',
          }), react.createElement('path', {
            d: 'M6.5 11.5v.5a1.5 1.5 0 0 0 3 0v-.5',
            stroke: 'currentColor', strokeWidth: '1.4', strokeLinecap: 'round',
          }))
        }

        function MeetingShell(props) {
          const panel = react.useSyncExternalStore(props.hooks.panelInfo.subscribe, props.hooks.panelInfo.getSnapshot)
          const sessions = react.useSyncExternalStore(props.hooks.sessions.subscribe, props.hooks.sessions.getSnapshot)
          const [selected, setSelected] = react.useState(null)
          const [tab, setTab] = react.useState('transcript')
          const [live, setLive] = react.useState(false)
          const [mic, setMic] = react.useState(true)
          const [room, setRoom] = react.useState(true)
          if (panel.activePanelId !== PANEL_ID) return null
          const rows = []
          for (const id of sessions.ids ?? []) {
            const session = sessions.byId?.[id]
            if (session !== undefined && isMeeting(session)) rows.push(session)
          }
          rows.sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0))
          const current = rows.find(session => session.id === selected) ?? rows[0]
          const column = { display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }
          return react.createElement('div', {
            'data-meeting-shell': 'on',
            style: {
              position: 'absolute', inset: 0, display: 'flex', background: '#f7f7f8',
              color: '#1a1a1a', font: '13px/1.5 -apple-system, BlinkMacSystemFont, sans-serif',
            },
          }, react.createElement('aside', {
            style: { ...column, width: 280, flex: 'none', background: '#ececee', borderRight: '1px solid #e0e0e2' },
          }, react.createElement('div', { style: { padding: '18px 16px 8px', fontWeight: 650, fontSize: 15 } }, '会议区'),
          react.createElement('div', { style: { overflow: 'auto', padding: '4px 8px 12px' } },
            rows.length === 0
              ? react.createElement('div', { style: { padding: 8, opacity: 0.65 } }, '还没有会议记录')
              : rows.map(session => react.createElement('button', {
                key: session.id,
                type: 'button',
                onClick: () => setSelected(session.id),
                style: {
                  display: 'block', width: '100%', textAlign: 'left', border: 0, borderRadius: 8,
                  padding: '8px 10px', marginBottom: 2, cursor: 'pointer', color: 'inherit',
                  background: session.id === current?.id ? '#fff' : 'transparent',
                },
              }, labelOf(session))))),
          react.createElement('section', { style: { ...column, flex: 1, background: '#fff' } },
            react.createElement('div', {
              style: { display: 'flex', gap: 4, padding: '14px 16px 0', borderBottom: '1px solid #eee' },
            }, TABS.map(([id, name]) => react.createElement('button', {
              key: id,
              type: 'button',
              onClick: () => setTab(id),
              style: {
                border: 0, background: 'transparent', cursor: 'pointer', padding: '8px 12px',
                color: tab === id ? '#1a1a1a' : '#888',
                borderBottom: tab === id ? '2px solid #1a1a1a' : '2px solid transparent',
              },
            }, name))),
            react.createElement('div', { style: { padding: 24, overflow: 'auto' } },
              react.createElement('h1', { style: { margin: '0 0 8px', fontSize: 22 } }, current ? labelOf(current) : '会议模式'),
              current && react.createElement('div', { style: { opacity: 0.6, marginBottom: 16 } }, whenOf(current)),
              tab === 'transcript' && react.createElement('p', { style: { margin: 0 } }, current
                ? '转写在这条会议自己的记录里。说话人分段会显示在这里，不使用旁边的会话页。'
                : '从左侧会议区选择一场会议。'),
              tab === 'notes' && react.createElement('textarea', {
                key: current?.id ?? 'empty',
                defaultValue: '',
                placeholder: '这场会议的笔记',
                style: { width: '100%', minHeight: 220, border: '1px solid #e4e4e6', borderRadius: 8, padding: 12, font: 'inherit' },
              }),
              tab === 'record' && react.createElement('p', { style: { margin: 0 } }, current
                ? `目录：${current.cwd || '未记录'}`
                : '没有选中的会议。'),
              tab === 'talk' && react.createElement('p', { style: { margin: 0 } }, '对话页只属于这场会议，不切回 DeepSeek 的会话。'))),
          react.createElement('aside', {
            style: { ...column, width: 300, flex: 'none', background: '#fafafa', borderLeft: '1px solid #e0e0e2', padding: 16, gap: 12 },
          }, react.createElement('div', { style: { fontWeight: 650 } }, '会议控制'),
          react.createElement('label', { style: { display: 'flex', gap: 8 } },
            react.createElement('input', { type: 'checkbox', checked: mic, onChange: event => setMic(event.target.checked) }), '麦克风'),
          react.createElement('label', { style: { display: 'flex', gap: 8 } },
            react.createElement('input', { type: 'checkbox', checked: room, onChange: event => setRoom(event.target.checked) }), '会场声音'),
          react.createElement('button', {
            type: 'button',
            onClick: () => setLive(value => !value),
            style: {
              padding: '8px 12px', borderRadius: 8, border: 0, cursor: 'pointer',
              background: live ? '#b42318' : '#1a1a1a', color: '#fff',
            },
          }, live ? '结束会议' : '开始会议'),
          react.createElement('div', { style: { opacity: 0.65 } }, live ? '会议进行中。转写主机还没有接到这层。' : '尚未开始。'),
          react.createElement('button', {
            type: 'button',
            onClick: () => props.leave(),
            style: { marginTop: 'auto', padding: '8px 12px', borderRadius: 8, border: '1px solid #ccc', background: '#fff', cursor: 'pointer' },
          }, '返回会话')))
        }

        function apply(ctx) {
          ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: -1,
            label: () => '会议模式',
          }, MeetingIcon))
          ctx.slots.inject('main', () => ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            inject: () => ({}),
          }, function MeetingHold() { return null }))
          ctx.slots.inject('shell.overlay', () => ctx.slots.register({
            name: 'shell.overlay',
            id: 'meeting-shell',
            inject: () => ({
              hooks: { panelInfo: ctx.layout.panelInfo, sessions: ctx.sessions.list },
              leave: () => { ctx.layout.selectPanel(null) },
            }),
          }, MeetingShell))
        }

        exports.name = 'dsh-meeting-mode'
        exports.inject = ['slots', 'sessions', 'layout']
        exports.apply = apply
        return module.exports
      },
    })
  } catch (error) {
    console.warn('[dsh-meeting-mode] client failed to load', error)
  }
})()
