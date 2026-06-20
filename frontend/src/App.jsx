import { useState, useEffect } from 'react'
import axios from 'axios'

const API_URL = 'http://localhost:8000'

function App() {
  const [backendReady, setBackendReady] = useState(false)
  const [backendError, setBackendError] = useState(false)
  const [file, setFile] = useState(null)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [uploadLoading, setUploadLoading] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [notification, setNotification] = useState(null)
  const [uploadedFiles, setUploadedFiles] = useState([])

  // Check backend health on mount
  useEffect(() => {
    const checkBackend = async () => {
      try {
        await axios.get(`${API_URL}/`, { timeout: 5000 })
        setBackendReady(true)
        setBackendError(false)
      } catch (err) {
        setBackendError(true)
        setBackendReady(false)
        setTimeout(checkBackend, 3000)
      }
    }
    checkBackend()
  }, [])

  const showNotification = (msg, type = 'info') => {
    setNotification({ msg, type })
    setTimeout(() => setNotification(null), 4000)
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) {
      showNotification('Please select a PDF file', 'warning')
      return
    }

    setUploadLoading(true)
    const formData = new FormData()
    formData.append('file', file)

    try {
      await axios.post(`${API_URL}/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000
      })
      setUploadedFiles([...uploadedFiles, file.name])
      showNotification(`✓ ${file.name} uploaded successfully!`, 'success')
      setFile(null)
    } catch (error) {
      console.error('Upload error:', error)
      showNotification('Failed to upload file', 'error')
    } finally {
      setUploadLoading(false)
    }
  }

  const handleAsk = async (e) => {
    e.preventDefault()
    if (!question.trim()) return

    if (uploadedFiles.length === 0) {
      showNotification('Please upload a document first', 'warning')
      return
    }

    setChatLoading(true)
    setAnswer('')

    try {
      const response = await axios.post(`${API_URL}/chat`, { question }, { timeout: 30000 })
      setAnswer(response.data.answer)
      setQuestion('')
    } catch (error) {
      console.error('Chat error:', error)
      showNotification('Failed to get answer', 'error')
    } finally {
      setChatLoading(false)
    }
  }

  return (
    <div className="app-wrapper">
      {/* Loading overlay */}
      {!backendReady && !backendError && (
        <div className="overlay">
          <div className="loader-container">
            <div className="spinner"></div>
            <div>Connecting to backend...</div>
          </div>
        </div>
      )}

      {/* Backend error state */}
      {backendError && (
        <div className="overlay error-state">
          <div className="error-box">
            <div className="error-title">⚠️ Backend Unavailable</div>
            <p>Could not reach API at {API_URL}</p>
            <p className="retry-text">Retrying connection...</p>
          </div>
        </div>
      )}

      {/* Main app (visible when backend is ready) */}
      {backendReady && (
        <div className="app-container">
          {/* Header */}
          <header className="header">
            <div className="header-content">
              <h1 className="title">🤖 Enterprise RAG</h1>
              <p className="subtitle">Chat with your documents powered by Groq</p>
              <div className="status-badge success">● Connected</div>
            </div>
          </header>

          <main className="main-content">
            {/* Notification toast */}
            {notification && (
              <div className={`toast ${notification.type}`}>
                {notification.msg}
              </div>
            )}

            <div className="grid-layout">
              {/* Upload section */}
              <section className="card upload-card">
                <div className="card-header">
                  <h2>📄 Upload Documents</h2>
                  {uploadedFiles.length > 0 && (
                    <span className="file-count">{uploadedFiles.length} file(s)</span>
                  )}
                </div>

                <form onSubmit={handleUpload} className="form">
                  <div className="file-input-wrapper">
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      disabled={uploadLoading}
                      id="file-input"
                    />
                    <label htmlFor="file-input" className="file-label">
                      {file ? `📎 ${file.name}` : '📁 Select PDF file'}
                    </label>
                  </div>

                  <button type="submit" disabled={uploadLoading || !file} className="btn btn-primary">
                    {uploadLoading ? (
                      <>
                        <span className="spin">⟳</span> Uploading...
                      </>
                    ) : (
                      <>↑ Upload</>
                    )}
                  </button>
                </form>

                {uploadedFiles.length > 0 && (
                  <div className="uploaded-files">
                    <p className="files-title">Uploaded:</p>
                    {uploadedFiles.map((fname, idx) => (
                      <div key={idx} className="file-tag">✓ {fname}</div>
                    ))}
                  </div>
                )}
              </section>

              {/* Chat section */}
              <section className="card chat-card">
                <div className="card-header">
                  <h2>💬 Ask a Question</h2>
                </div>

                <form onSubmit={handleAsk} className="form">
                  <div className="input-group">
                    <input
                      type="text"
                      placeholder="What do you want to know?"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      disabled={chatLoading}
                      className="input-field"
                    />
                    <button type="submit" disabled={chatLoading || !question.trim()} className="btn btn-primary">
                      {chatLoading ? (
                        <span className="spin">⟳</span>
                      ) : (
                        <>✓ Ask</>
                      )}
                    </button>
                  </div>
                </form>

                {answer && (
                  <div className="answer-box">
                    <div className="answer-label">📝 Answer:</div>
                    <div className="answer-text">{answer}</div>
                  </div>
                )}
              </section>
            </div>
          </main>
        </div>
      )}
    </div>
  )
}

export default App