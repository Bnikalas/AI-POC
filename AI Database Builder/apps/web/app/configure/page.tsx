'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

const API_URL = process.env.NEXT_PUBLIC_ORCHESTRATOR_URL

type TargetEngine = 'athena' | 'snowflake' | 'sqlserver'

export default function ConfigurePage() {
  const router = useRouter()
  const [uploadedFile, setUploadedFile] = useState<string | null>(null)
  const [targetEngine, setTargetEngine] = useState<TargetEngine>('athena')
  const [enableApply, setEnableApply] = useState(false)
  const [allowDestructive, setAllowDestructive] = useState(false)
  const [generateProcedures, setGenerateProcedures] = useState(false)
  const [generateViews, setGenerateViews] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const file = sessionStorage.getItem('uploadedFile')
    if (!file) {
      router.push('/')
      return
    }
    setUploadedFile(file)
  }, [router])

  const handleGeneratePlan = async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`${API_URL}/api/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetEngine,
          enableProfiling: true,
          enableDesign: true,
          enableGeneration: true,
          enableApply,
          enableVerification: enableApply,
          allowDestructive,
          generateProcedures,
          generateViews,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Failed to generate plan')
      }

      const data = await response.json()
      sessionStorage.setItem('executionPlan', JSON.stringify(data.plan))
      router.push('/execute')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate plan')
    } finally {
      setLoading(false)
    }
  }

  if (!uploadedFile) {
    return <div>Loading...</div>
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Configure Workflow</h1>
      
      <div className="bg-white shadow rounded-lg p-6 space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Target Database Engine
          </label>
          <select
            value={targetEngine}
            onChange={(e) => setTargetEngine(e.target.value as TargetEngine)}
            className="block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="athena">AWS Athena</option>
            <option value="snowflake">Snowflake</option>
            <option value="sqlserver">SQL Server</option>
          </select>
        </div>

        <div className="space-y-3">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={enableApply}
              onChange={(e) => setEnableApply(e.target.checked)}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Apply changes to database</span>
          </label>

          {enableApply && (
            <label className="flex items-center ml-6">
              <input
                type="checkbox"
                checked={allowDestructive}
                onChange={(e) => setAllowDestructive(e.target.checked)}
                className="h-4 w-4 text-blue-600 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">Allow destructive operations</span>
            </label>
          )}

          <label className="flex items-center">
            <input
              type="checkbox"
              checked={generateProcedures}
              onChange={(e) => setGenerateProcedures(e.target.checked)}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Generate stored procedures</span>
          </label>

          <label className="flex items-center">
            <input
              type="checkbox"
              checked={generateViews}
              onChange={(e) => setGenerateViews(e.target.checked)}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Generate views</span>
          </label>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        <button
          onClick={handleGeneratePlan}
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          {loading ? 'Generating Plan...' : 'Generate Execution Plan'}
        </button>
      </div>
    </div>
  )
}
