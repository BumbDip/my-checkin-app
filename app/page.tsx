'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/utils/supabaseClient'

export default function Home() {
  const [jobs, setAssignments] = useState<any[]>([])
  const [selectedJob, setSelectedJob] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [activeLogId, setActiveLogId] = useState<any>(null)
  const [session, setSession] = useState<any>(null)
  
  // Login States
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // 1. Init App (Check Session & Jobs)
  useEffect(() => {
    async function initApp() {
      // Check for active user
      const { data: { session } } = await supabase.auth.getSession()
      setSession(session)

      if (session) {
        loadData(session.user.id)
      }
    }
    initApp()
  }, [])

  async function loadData(userId: string) {
    // Load Jobs
    const { data: jobs } = await supabase.from('assignments').select('*')
    if (jobs) setAssignments(jobs)

    // Check for active clock-in
    const { data: openLog } = await supabase
      .from('time_logs')
      .select('*')
      .eq('user_id', userId)
      .is('clock_out_time', null)
      .maybeSingle()

    if (openLog) {
      setActiveLogId(openLog.id)
      setSelectedJob(openLog.assignment_id)
      setStatus('🟢 You are currently Working')
    }
  }

  // 2. Auth Functions
  const handleLogin = async (e: any) => {
    e.preventDefault()
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      alert(error.message)
    } else {
      setSession(data.session)
      if (data.session) loadData(data.session.user.id)
    }
    setLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setStatus('')
    setActiveLogId(null)
  }

  // 3. Logic Functions
  const startJob = async () => {
    if (!selectedJob) return
    setLoading(true)

    navigator.geolocation.getCurrentPosition(async (position) => {
      const { data, error } = await supabase
        .from('time_logs')
        .insert([{ 
            assignment_id: selectedJob,
            user_id: session.user.id,
            clock_in_loc: `POINT(${position.coords.longitude} ${position.coords.latitude})`
        }])
        .select()
        .single()

      if (error) {
        alert("Error: " + error.message)
      } else {
        setActiveLogId(data.id)
        setStatus('🟢 You are currently Working')
      }
      setLoading(false)
    }, (err) => {
      alert("GPS Error: " + err.message)
      setLoading(false)
    })
  }

  const finishJob = async () => {
    if (!activeLogId) return
    setLoading(true)

    navigator.geolocation.getCurrentPosition(async (position) => {
      const { error } = await supabase
        .from('time_logs')
        .update({ 
          clock_out_time: new Date().toISOString(),
          clock_out_loc: `POINT(${position.coords.longitude} ${position.coords.latitude})`
        })
        .eq('id', activeLogId)

      if (error) {
        alert("Error: " + error.message)
      } else {
        setActiveLogId(null)
        setStatus('🔴 Shift Ended. Good job.')
        setSelectedJob('')
      }
      setLoading(false)
    }, (err) => {
      alert("GPS Error: " + err.message)
      setLoading(false)
    })
  }

  // --- RENDER: LOGIN SCREEN ---
  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Driver Portal</h1>
          <p className="text-gray-500 mb-6">Please log in to start your shift.</p>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 p-3 text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="driver@company.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Password</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 p-3 text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="••••••••"
                required
              />
            </div>
            <button 
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg transition-all"
            >
              {loading ? 'Logging in...' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  // --- RENDER: DASHBOARD (Logged In) ---
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="bg-white shadow-sm p-4 flex justify-between items-center">
        <h1 className="font-bold text-lg text-blue-600">📍 GeoTrack</h1>
        <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-red-500">
          Logout
        </button>
      </header>

      <main className="p-6 max-w-md mx-auto space-y-6">
        
        {/* Status Card */}
        <div className={`p-4 rounded-xl border-l-4 shadow-sm bg-white ${activeLogId ? 'border-green-500' : 'border-gray-300'}`}>
          <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">Current Status</p>
          <p className="text-xl font-bold mt-1">
            {activeLogId ? 'ON DUTY' : 'OFF DUTY'}
          </p>
          {status && <p className="text-sm text-gray-500 mt-1">{status}</p>}
        </div>

        {/* Action Area */}
        <div className="bg-white rounded-2xl shadow-lg p-6 space-y-6">
          {!activeLogId ? (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Select Route</label>
                <select 
                  className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl text-lg appearance-none focus:ring-2 focus:ring-blue-500 outline-none"
                  onChange={(e) => setSelectedJob(e.target.value)}
                  value={selectedJob}
                >
                  <option value="">-- Choose a Route --</option>
                  {jobs.map(job => (
                    <option key={job.id} value={job.id}>{job.title}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={startJob}
                disabled={!selectedJob || loading}
                className={`w-full py-5 rounded-xl text-xl font-bold text-white shadow-md transition-transform active:scale-95 ${
                  !selectedJob ? 'bg-gray-300 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {loading ? 'Starting...' : '🚀 START SHIFT'}
              </button>
            </>
          ) : (
            <div className="text-center space-y-6">
              <div className="bg-blue-50 text-blue-800 p-4 rounded-lg">
                <p className="text-sm">Active Job</p>
                <p className="font-bold text-lg">
                  {jobs.find(j => j.id === selectedJob)?.title || 'Loading...'}
                </p>
              </div>

              <button
                onClick={finishJob}
                disabled={loading}
                className="w-full py-5 rounded-xl text-xl font-bold text-white bg-red-600 hover:bg-red-700 shadow-md transition-transform active:scale-95"
              >
                {loading ? 'Finishing...' : '⏹ END SHIFT'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
