'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

const API_URL = process.env.NEXT_PUBLIC_ORCHESTRATOR_URL

type PhaseStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped'

interface PhaseState {
  phase: string
  status: PhaseStatus
  startedAt?: string
  completedAt?: string
}

export default function ExecutePage() {
  const router = useRouter()
  const [workflowId, setWorkflowId] = useState<string | null>(null)
  const [phases, setPhases] = useState<PhaseState[]>([])
  const [executing, setExecuting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const plan = sessionStorage.getItem('executionPlan')
    const file = sessionStorage.getItem('uploadedFile')
    
    if (!plan || !file) {
      router.push('/')
    }
  }, [router])

  const startExecution = async () => {
    const planStr = sessionStorage.getItem('executionPlan')
    const file = sessionStorage.getItem('uploadedFile')
    
    if (!planStr || !file) return

    setExecuting(true)
    setError(null)

    try {
      const plan = JSON.parse(planStr)
      const response = await fetch(`${API_URL}/api/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan,
          uploadedFiles: [file],
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Execution failed')
      }

      const data = await response.json()
      setWorkflowId(data.workflowId)
      pollStatus(data.workflowId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Execution failed')
      setExecuting(false)
    }
  }

  const pollStatus = async (id: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`${API_URL}/api/status/${id}`)
        if (!response.ok) throw new Error('Failed to fetch status')

        const data = await response.json()
        setPhases(data.phases)

        const allDone = data.phases.every((p: PhaseState) => 
          p.status === 'completed' || p.status === 'failed' || p.status === 'skipped'
        )

        if (allDone) {
          clearInterval(interval)
          setExecuting(false)
        }
      } catch (err) {
        console.error('Status poll error:', err)
      }
    }, 2000)
  }

  const getStatusIcon = (status: PhaseStatus) => {
    switch (status) {
      case 'completed': return '✓'
      case 'running': return '⟳'
      case 'failed': return '✗'
      case 'skipped': return '−'
      default: return '○'
    }
  }

  const getStatusColor = (status: PhaseStatus) => {
    switch (status) {
      case 'completed': return 'text-green-600'
      case 'running': return 'text-blue-600'
      case 'failed': return 'text-red-600'
      case 'skipped': return 'text-gray-400'
      default: return 'text-gray-300'
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Execute Workflow</h1>
      
      <div className="bg-white shadow rounded-lg p-6 space-y-6">
        {!workflowId ? (
          <>
            <p className="text-gray-700">Ready to execute workflow. Click below to start.</p>
            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-md">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}
            <button
              onClick={startExecution}
              disabled={executing}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {executing ? 'Starting...' : 'Start Execution'}
            </button>
          </>
        ) : (
          <>
            <div className="mb-4">
              <p className="text-sm text-gray-600">Workflow ID: {workflowId}</p>
            </div>

            <div className="space-y-3">
              {phases.map((phase) => (
                <div key={phase.phase} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
                  <div className="flex items-center space-x-3">
                    <span className={`text-2xl ${getStatusColor(phase.status)}`}>
                      {getStatusIcon(phase.status)}
                    </span>
                    <span className="font-medium capitalize">{phase.phase}</span>
                  </div>
                  <span className={`text-sm ${getStatusColor(phase.status)}`}>
                    {phase.status}
                  </span>
                </div>
              ))}
            </div>

            {!executing && (
              <button
                onClick={() => router.push(`/artifacts/${workflowId}`)}
                className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700"
              >
                View Artifacts
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
