import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'
const TOKEN_KEY = 'quantity_measurement_token'

const UNIT_OPTIONS = {
  LENGTH: ['FEET', 'INCH'],
  TEMPERATURE: ['CELSIUS', 'FAHRENHEIT'],
}

const initialAuthForm = { username: '', password: '' }
const initialCompareAddForm = {
  thisQuantity: { value: '', unit: 'FEET', measurementType: 'LENGTH' },
  thatQuantity: { value: '', unit: 'INCH', measurementType: 'LENGTH' },
}
const initialConvertForm = { value: '', fromUnit: 'FEET', toUnit: 'INCH' }

function App() {
  const [token, setToken] = useState(localStorage.getItem(TOKEN_KEY) || '')
  const [authMode, setAuthMode] = useState('login')
  const [signupForm, setSignupForm] = useState(initialAuthForm)
  const [loginForm, setLoginForm] = useState(initialAuthForm)
  const [compareForm, setCompareForm] = useState(initialCompareAddForm)
  const [addForm, setAddForm] = useState(initialCompareAddForm)
  const [convertForm, setConvertForm] = useState(initialConvertForm)
  const [history, setHistory] = useState([])
  const [response, setResponse] = useState('')
  const [error, setError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyDeletingId, setHistoryDeletingId] = useState(null)

  const api = useMemo(() => {
    const instance = axios.create({ baseURL: API_BASE_URL })
    instance.interceptors.request.use((config) => {
      const savedToken = localStorage.getItem(TOKEN_KEY)
      if (savedToken) {
        config.headers.Authorization = `Bearer ${savedToken}`
      }
      return config
    })
    return instance
  }, [])

  const safeRequest = useCallback(
    async (requestFn, successMessage, setLoadingState = setActionLoading) => {
      setLoadingState(true)
      setError('')
      try {
        const result = await requestFn()
        if (successMessage) setResponse(successMessage)
        return result
      } catch (requestError) {
        const backendMessage =
          requestError.response?.data?.message ||
          requestError.response?.data ||
          'Something went wrong'
        setError(String(backendMessage))
        setResponse('')
        return null
      } finally {
        setLoadingState(false)
      }
    },
    [setActionLoading],
  )

  const handleSignup = async (event) => {
    event.preventDefault()
    const result = await safeRequest(
      () => api.post('/auth/signup', signupForm),
      'Signup successful. Please login to continue.',
      setAuthLoading,
    )
    if (result) {
      setSignupForm(initialAuthForm)
      setAuthMode('login')
    }
  }

  const handleLogin = async (event) => {
    event.preventDefault()
    const result = await safeRequest(
      () => api.post('/auth/login', loginForm),
      null,
      setAuthLoading,
    )
    if (!result?.data) return
    const nextToken = result.data
    localStorage.setItem(TOKEN_KEY, nextToken)
    setToken(nextToken)
    setLoginForm(initialAuthForm)
    setResponse('Login successful.')
    // History will be loaded automatically by useEffect when token changes
  }

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setToken('')
    setHistory([])
    setResponse('Logged out successfully.')
  }

  const handleCompare = async (event) => {
    event.preventDefault()

    if (compareForm.thisQuantity.measurementType !== compareForm.thatQuantity.measurementType) {
      setError('Measurement types must match for comparison.')
      setResponse('')
      return
    }

    const result = await safeRequest(
      () => api.post('/api/v1/quantities/compare', normalizeQuantityForm(compareForm)),
      null,
      setActionLoading,
    )
    if (result?.data) {
      setResponse(`Compare Result: ${result.data}`)
      loadHistory(false)
    }
  }

  const handleAdd = async (event) => {
    event.preventDefault()

    if (addForm.thisQuantity.measurementType !== addForm.thatQuantity.measurementType) {
      setError('Measurement types must match for addition.')
      setResponse('')
      return
    }

    const result = await safeRequest(
      () => api.post('/api/v1/quantities/add', normalizeQuantityForm(addForm)),
      null,
      setActionLoading,
    )
    if (result?.data !== undefined) {
      setResponse(`Add Result: ${result.data}`)
      loadHistory(false)
    }
  }

  const handleConvert = async (event) => {
    event.preventDefault()
    const payload = { ...convertForm, value: Number(convertForm.value) }
    const result = await safeRequest(() => api.post('/api/v1/quantities/convert', payload), null, setActionLoading)
    if (result?.data !== undefined) {
      setResponse(`Converted Value: ${result.data}`)
      loadHistory(false)
    }
  }

  const loadHistory = useCallback(
    async (showStatus = true) => {
      const result = await safeRequest(
        () => api.get('/api/v1/quantities/history'),
        showStatus ? 'History loaded.' : null,
        setHistoryLoading,
      )
      if (result?.data) {
        setHistory(result.data)
      }
    },
    [safeRequest, api],
  )

  const handleDeleteHistoryEntry = async (id) => {
    setHistoryDeletingId(id)
    setError('')
    try {
      const result = await api.delete(`/api/v1/quantities/history/${id}`)
      setResponse(result.data || 'Entry deleted.')
      setHistory((prev) => prev.filter((item) => item.id !== id))
    } catch (requestError) {
      const backendMessage =
        requestError.response?.data?.message ||
        requestError.response?.data ||
        'Unable to delete history entry'
      setError(String(backendMessage))
      setResponse('')
    } finally {
      setHistoryDeletingId(null)
    }
  }

  useEffect(() => {
    if (!token) {
      setHistory([])
      return
    }

    const fetchHistory = async () => {
      await loadHistory(false)
    }

    fetchHistory()
  }, [token, loadHistory])

  const updateQuantityGroup = (setter, side, field, value) => {
    setter((prev) => {
      const next = { ...prev, [side]: { ...prev[side], [field]: value } }
      if (field === 'measurementType') next[side].unit = UNIT_OPTIONS[value][0]
      return next
    })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="tag">Quantity Measurement Suite</p>
          <h1 className="title">Welcome to Quantity Measurement</h1>
        </div>
        {token && (
          <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>
            Logout
          </button>
        )}
      </header>

      <main className="container py-4">
        {!token ? (
          <section className="auth-wrap card border-0 shadow">
            <div className="card-body p-4 p-lg-5">
              <div className="auth-switch mb-4">
                <button
                  className={`btn ${authMode === 'login' ? 'btn-primary' : 'btn-outline-primary'}`}
                  onClick={() => setAuthMode('login')}
                >
                  Login
                </button>
                <button
                  className={`btn ${authMode === 'signup' ? 'btn-primary' : 'btn-outline-primary'}`}
                  onClick={() => setAuthMode('signup')}
                >
                  Signup
                </button>
              </div>

              {authMode === 'login' ? (
                <AuthCard
                  title="Welcome Back"
                  subtitle="Login to access quantity tools"
                  form={loginForm}
                  onChange={setLoginForm}
                  onSubmit={handleLogin}
                  buttonText="Login"
                  loading={authLoading}
                />
              ) : (
                <AuthCard
                  title="Create Account"
                  subtitle="Signup and start using measurements"
                  form={signupForm}
                  onChange={setSignupForm}
                  onSubmit={handleSignup}
                  buttonText="Create Account"
                  loading={authLoading}
                />
              )}
            </div>
          </section>
        ) : (
          <section className="row g-4">
            <div className="col-12">
              <div className="card border-0 shadow-sm info-card">
                <div className="card-body d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div>
                    <h2 className="h5 mb-1"></h2>
                    <p className="text-muted mb-0"></p>
                  </div>
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-primary" onClick={() => loadHistory(true)} disabled={historyLoading}>
                      Refresh History
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <QuantityFormCard
                title="Compare Quantities"
                formState={compareForm}
                setFormState={setCompareForm}
                updateQuantityGroup={updateQuantityGroup}
                onSubmit={handleCompare}
                buttonText="Compare"
                loading={actionLoading}
                buttonClass="btn-primary"
              />
            </div>

            <div className="col-lg-6">
              <QuantityFormCard
                title="Add Quantities"
                formState={addForm}
                setFormState={setAddForm}
                updateQuantityGroup={updateQuantityGroup}
                onSubmit={handleAdd}
                buttonText="Add Values"
                loading={actionLoading}
                buttonClass="btn-success"
              />
            </div>

            <div className="col-lg-6">
              <ConvertCard
                formState={convertForm}
                setFormState={setConvertForm}
                onSubmit={handleConvert}
                loading={actionLoading}
              />
            </div>

            <div className="col-lg-6">
              <HistoryCard
                history={history}
                onDeleteEntry={handleDeleteHistoryEntry}
                deletingId={historyDeletingId}
              />
            </div>
          </section>
        )}

        {response && <div className="alert alert-success mt-4 shadow-sm">{response}</div>}
        {error && <div className="alert alert-danger mt-4 shadow-sm">{error}</div>}
      </main>
    </div>
  )
}

function AuthCard({ title, subtitle, form, onChange, onSubmit, buttonText, loading }) {
  return (
    <div>
      <h2 className="h4 mb-1">{title}</h2>
      <p className="text-muted mb-4">{subtitle}</p>
      <form onSubmit={onSubmit}>
        <div className="mb-3">
          <label className="form-label">Username</label>
          <input
            className="form-control form-control-lg"
            value={form.username}
            onChange={(event) => onChange({ ...form, username: event.target.value })}
            placeholder="Enter username"
            required
          />
        </div>
        <div className="mb-4">
          <label className="form-label">Password</label>
          <input
            type="password"
            className="form-control form-control-lg"
            value={form.password}
            onChange={(event) => onChange({ ...form, password: event.target.value })}
            placeholder="Enter password"
            required
          />
        </div>
        <button className="btn btn-primary w-100 btn-lg" disabled={loading}>
          {buttonText}
        </button>
      </form>
    </div>
  )
}

function QuantityFormCard({
  title,
  formState,
  setFormState,
  updateQuantityGroup,
  onSubmit,
  buttonText,
  loading,
  buttonClass,
}) {
  return (
    <div className="card border-0 shadow-sm h-100">
      <div className="card-body">
        <h3 className="h5 mb-3">{title}</h3>
        <form onSubmit={onSubmit}>
          <QuantityGroup
            label="First Quantity"
            value={formState.thisQuantity}
            onChange={(field, value) =>
              updateQuantityGroup(setFormState, 'thisQuantity', field, value)
            }
          />
          <QuantityGroup
            label="Second Quantity"
            value={formState.thatQuantity}
            onChange={(field, value) =>
              updateQuantityGroup(setFormState, 'thatQuantity', field, value)
            }
          />
          <button className={`btn ${buttonClass} w-100`} disabled={loading}>
            {buttonText}
          </button>
        </form>
      </div>
    </div>
  )
}

function QuantityGroup({ label, value, onChange }) {
  return (
    <fieldset className="group-box mb-3">
      <legend>{label}</legend>
      <div className="row g-2">
        <div className="col-12">
          <label className="form-label">Value</label>
          <input
            type="number"
            step="any"
            className="form-control"
            value={value.value}
            onChange={(event) => onChange('value', event.target.value)}
            required
          />
        </div>
        <div className="col-md-6">
          <label className="form-label">Type</label>
          <select
            className="form-select"
            value={value.measurementType}
            onChange={(event) => onChange('measurementType', event.target.value)}
          >
            {Object.keys(UNIT_OPTIONS).map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-6">
          <label className="form-label">Unit</label>
          <select
            className="form-select"
            value={value.unit}
            onChange={(event) => onChange('unit', event.target.value)}
          >
            {UNIT_OPTIONS[value.measurementType].map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
      </div>
    </fieldset>
  )
}

function ConvertCard({ formState, setFormState, onSubmit, loading }) {
  return (
    <div className="card border-0 shadow-sm h-100">
      <div className="card-body">
        <h3 className="h5 mb-3">Convert Quantity</h3>
        <form onSubmit={onSubmit}>
          <div className="mb-3">
            <label className="form-label">Value</label>
            <input
              type="number"
              step="any"
              className="form-control"
              value={formState.value}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, value: event.target.value }))
              }
              required
            />
          </div>
          <div className="row g-2 mb-3">
            <div className="col-md-6">
              <label className="form-label">From Unit</label>
              <select
                className="form-select"
                value={formState.fromUnit}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, fromUnit: event.target.value }))
                }
              >
                {flatUnits().map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">To Unit</label>
              <select
                className="form-select"
                value={formState.toUnit}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, toUnit: event.target.value }))
                }
              >
                {flatUnits().map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button className="btn btn-warning w-100" disabled={loading}>
            Convert Value
          </button>
        </form>
      </div>
    </div>
  )
}

function HistoryCard({ history, onDeleteEntry, deletingId }) {
  return (
    <div className="card border-0 shadow-sm h-100">
      <div className="card-body">
        <h3 className="h5 mb-3">History</h3>
        <div className="table-responsive">
          <table className="table align-middle table-hover">
            <thead>
              <tr>
                <th>Operation</th>
                <th>First</th>
                <th>Second</th>
                <th>Result</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center text-muted py-4">
                    No records yet. Run any operation and refresh history.
                  </td>
                </tr>
              ) : (
                history.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="badge text-bg-dark">{item.operation}</span>
                    </td>
                    <td>
                      {item.thisValue} {item.thisUnit}
                    </td>
                    <td>
                      {item.thatValue} {item.thatUnit}
                    </td>
                    <td>{item.resultValue ?? '-'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        disabled={deletingId === item.id}
                        onClick={() => onDeleteEntry(item.id)}
                      >
                        {deletingId === item.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function flatUnits() {
  return Object.values(UNIT_OPTIONS).flat()
}

function normalizeQuantityForm(formData) {
  return {
    thisQuantity: {
      ...formData.thisQuantity,
      value: Number(formData.thisQuantity.value),
    },
    thatQuantity: {
      ...formData.thatQuantity,
      value: Number(formData.thatQuantity.value),
    },
  }
}

export default App
