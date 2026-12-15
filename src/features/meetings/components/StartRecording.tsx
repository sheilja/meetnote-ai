
import { useState } from 'react'
import { Mic, Headphones, ShieldCheck, ArrowRight } from 'lucide-react'

interface StartRecordingProps {
  onStartRecording: (title: string) => void
}

export function StartRecording({ onStartRecording }: StartRecordingProps) {
  const [title, setTitle] = useState('')
  const [source, setSource] = useState<'microphone' | 'system'>('microphone')

  return (
    <div className="mx-auto max-w-4xl">
      <div>
        <span className="text-sm font-medium text-violet-600">
          NEW RECORDING
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Capture your next conversation
        </h1>
        <p className="mt-2 text-slate-500">
          Record, transcribe and keep all your meeting notes in one place.
        </p>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">
          Recording details
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Give your recording a name so you can find it later.
        </p>

        <div className="mt-6">
          <label
            htmlFor="meeting-title"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Meeting title
          </label>
          <input
            id="meeting-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Product planning discussion"
            className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
          />
        </div>

        <div className="mt-8">
          <h3 className="text-sm font-semibold text-slate-900">
            Audio source
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Choose where the conversation audio will come from.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSource('microphone')}
              className={`rounded-xl border p-4 text-left transition ${
                source === 'microphone'
                  ? 'border-violet-500 bg-violet-50 ring-1 ring-violet-500'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <Mic
                  size={22}
                  className={source === 'microphone' ? 'text-violet-600' : 'text-slate-500'}
                />
                <span className={`h-4 w-4 rounded-full border-2 ${
                  source === 'microphone'
                    ? 'border-violet-600 bg-violet-600 ring-2 ring-violet-100'
                    : 'border-slate-300'
                }`} />
              </div>
              <p className="mt-3 font-semibold text-slate-900">
                Device microphone
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                For in-person meetings and conversations around your device.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSource('system')}
              className={`rounded-xl border p-4 text-left transition ${
                source === 'system'
                  ? 'border-violet-500 bg-violet-50 ring-1 ring-violet-500'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <Headphones
                  size={22}
                  className={source === 'system' ? 'text-violet-600' : 'text-slate-500'}
                />
                <span className={`h-4 w-4 rounded-full border-2 ${
                  source === 'system'
                    ? 'border-violet-600 bg-violet-600 ring-2 ring-violet-100'
                    : 'border-slate-300'
                }`} />
              </div>
              <p className="mt-3 font-semibold text-slate-900">
                System audio
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                For online meetings and audio playing on your device.
              </p>
              <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">
                Coming soon
              </span>
            </button>
          </div>
        </div>

        <div className="mt-8 flex items-start gap-3 rounded-xl bg-slate-50 p-4">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-emerald-600" />
          <div>
            <p className="text-sm font-medium text-slate-800">
              Your recording stays private
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Make sure everyone in the conversation knows that recording is taking place.
            </p>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            disabled={!title.trim() || source === 'system'}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => {
              onStartRecording(title.trim());
            }}
          >
            Continue to recording
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </div>
  )
}
