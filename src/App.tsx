
import { useState } from 'react'
import { AppSidebar, type AppTab } from '@/components/layout/AppSidebar'
import { AppHeader } from '@/components/layout/AppHeader'
import { StartRecording } from '@/features/meetings/components/StartRecording'
import { AllRecordings } from '@/features/meetings/components/AllRecordings'
import { RecordingSession } from '@/features/meetings/components/RecordingSession'
import { MeetingDetail } from '@/features/meetings/components/MeetingDetail'

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<AppTab>('start')
  const [recordingTitle, setRecordingTitle] = useState('')
  const [showRecording, setShowRecording] = useState(false)
  // Step 7: which saved meeting is open (null = show the list)
  const [openMeetingId, setOpenMeetingId] = useState<string | null>(null)

  // Clicking a sidebar item always leaves the detail page
  const handleNavigate = (tab: AppTab) => {
    setOpenMeetingId(null)
    setActiveTab(tab)
  }

  const handleStartRecording = (title: string) => {
    setRecordingTitle(title)
    setShowRecording(true)
  }

  const handleBack = () => {
    setShowRecording(false)
    setActiveTab('start')
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {!showRecording && (
        <AppSidebar
          open={sidebarOpen}
          activeTab={activeTab}
          onNavigate={handleNavigate}
          onClose={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!showRecording && (
          <AppHeader onMenuClick={() => setSidebarOpen(true)} />
        )}

        <main className="flex-1 p-5 sm:p-8">
          {showRecording ? (
            <RecordingSession
              title={recordingTitle}
              onBack={handleBack}
            />
          ) : activeTab === 'start' ? (
            <StartRecording onStartRecording={handleStartRecording} />
          ) : openMeetingId ? (
            <MeetingDetail
              meetingId={openMeetingId}
              onBack={() => setOpenMeetingId(null)}
            />
          ) : (
            <AllRecordings onOpenMeeting={setOpenMeetingId} />
          )}
        </main>
      </div>
    </div>
  )
}
