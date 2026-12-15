
import { AudioLines, Mic, X } from 'lucide-react'

export type AppTab = 'start' | 'recordings'

const navigation = [
  { id: 'start' as const, label: 'Start Recording', icon: Mic },
  { id: 'recordings' as const, label: 'All Recordings', icon: AudioLines },
]

interface AppSidebarProps {
  open: boolean
  activeTab: AppTab
  onNavigate: (tab: AppTab) => void
  onClose: () => void
}

export function AppSidebar({
  open,
  activeTab,
  onNavigate,
  onClose,
}: AppSidebarProps) {
  return (
    <>
      {open && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-slate-100 px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white">
            <AudioLines size={21} />
          </div>
          <span className="text-lg font-bold text-slate-900">
            MeetNote<span className="text-violet-600"> AI</span>
          </span>
          <button
            onClick={onClose}
            className="ml-auto text-slate-500 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-2 px-4 py-6">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => {
                onNavigate(id)
                onClose()
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
                activeTab === id
                  ? 'bg-violet-50 text-violet-700'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>
      </aside>
    </>
  )
}
