'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'

const API_URL = process.env.NEXT_PUBLIC_ORCHESTRATOR_URL

interface ArtifactInfo {
  available: boolean
  url: string
  filename: string
}

export default function ArtifactsPage() {
  const params = useParams()
  const workflowId = params.workflowId as string
  const [artifacts, setArtifacts] = useState<Record<string, ArtifactInfo>>({})
  const [selectedArtifact, setSelectedArtifact] = useState<string | null>(null)
  const [content, setContent] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchArtifactList()
  }, [workflowId])

  const fetchArtifactList = async () => {
    try {
      const response = await fetch(`${API_URL}/api/artifacts/${workflowId}`)
      if (!response.ok) throw new Error('Failed to fetch artifacts')
      
      const data = await response.json()
      setArtifacts(data.artifacts)
      setLoading(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load artifacts')
      setLoading(false)
    }
  }

  const fetchArtifact = async (type: string) => {
    setSelectedArtifact(type)
    setContent('Loading...')
    
    try {
      const response = await fetch(`${API_URL}/api/artifacts/${workflowId}/${type}`)
      if (!response.ok) throw new Error('Failed to fetch artifact')
      
      const contentType = response.headers.get('content-type')
      if (contentType?.includes('application/json')) {
        const json = await response.json()
        setContent(JSON.stringify(json, null, 2))
      } else {
        const text = await response.text()
        setContent(text)
      }
    } catch (err) {
      setContent(`Error: ${err instanceof Error ? err.message : 'Failed to load'}`)
    }
  }

  const renderContent = () => {
    if (!selectedArtifact || !content) return null

    if (selectedArtifact === 'erd' && content.startsWith('erDiagram')) {
      return (
        <div className="bg-white p-4 rounded border">
          <pre className="text-sm overflow-x-auto">{content}</pre>
          <p className="mt-4 text-sm text-gray-600">
            Copy the Mermaid diagram above and paste it into a Mermaid renderer to visualize.
          </p>
        </div>
      )
    }

    if (selectedArtifact === 'summary') {
      return (
        <div className="bg-white p-6 rounded border prose max-w-none">
          <pre className="whitespace-pre-wrap font-sans">{content}</pre>
        </div>
      )
    }

    return (
      <div className="bg-gray-900 text-gray-100 p-4 rounded overflow-x-auto">
        <pre className="text-sm">{content}</pre>
      </div>
    )
  }

  if (loading) {
    return <div className="text-center py-8">Loading artifacts...</div>
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-800">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Workflow Artifacts</h1>
      <p className="text-sm text-gray-600 mb-6">Workflow ID: {workflowId}</p>
      
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white shadow rounded-lg p-4">
            <h2 className="font-semibold text-gray-900 mb-3">Available Artifacts</h2>
            <div className="space-y-2">
              {Object.entries(artifacts).map(([type, info]) => (
                info.available && (
                  <button
                    key={type}
                    onClick={() => fetchArtifact(type)}
                    className={`w-full text-left px-3 py-2 rounded text-sm ${
                      selectedArtifact === type
                        ? 'bg-blue-100 text-blue-900'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    {info.filename}
                  </button>
                )
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          {selectedArtifact ? (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  {artifacts[selectedArtifact]?.filename}
                </h2>
                <a
                  href={`${API_URL}/api/artifacts/${workflowId}/${selectedArtifact}`}
                  download
                  className="text-sm text-blue-600 hover:text-blue-800"
                >
                  Download
                </a>
              </div>
              {renderContent()}
            </div>
          ) : (
            <div className="bg-white shadow rounded-lg p-8 text-center text-gray-500">
              Select an artifact to view
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
