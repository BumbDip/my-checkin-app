'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/utils/supabaseClient'

export default function Home() {
  console.log("URL Check:", process.env.NEXT_PUBLIC_SUPABASE_URL);
  console.log("Key Check:", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [assignments, setAssignments] = useState<any[]>([])
  const [selectedJob, setSelectedJob] = useState<string>('')
  const [activeLogId, setActiveLogId] = useState<number | null>(null)

  // 1. Smart Loader: Load Jobs AND Check for active work
  useEffect(() => {
    async function initApp() {
      // A. Load the list of Jobs
      const { data: jobs } = await supabase.from('assignments').select('*')
      if (jobs) setAssignments(jobs)

      // B. Check if user is ALREADY working (Session Recovery)
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        // Look for a log that has NO clock_out_time
        const { data: openLog } = await supabase
          .from('time_logs')
          .select('*')
          .eq('user_id', user.id)
          .is('clock_out_time', null) // The magic filter
          .maybeSingle() // Expect only one active job, or none

        if (openLog) {
          // RESTORE THE STATE!
          setActiveLogId(openLog.id)
          setSelectedJob(openLog.assignment_id)
          setStatus('Welcome back! You are currently clocked in.')
        }
      }
    }
    initApp()
  }, [])

  // Helper: Get GPS Location
  const getPosition = () => {
    return new Promise<GeolocationPosition>((resolve, reject) => {
      if (!navigator.geolocation) reject('Geolocation not supported')
      navigator.geolocation.getCurrentPosition(resolve, reject)
    })
  }

  // 2. Clock In Function
  const handleClockIn = async () => {
    if (!selectedJob) return alert('Please select a job first!')
    setLoading(true)
    setStatus('Getting Location...')

    try {
      const pos = await getPosition()
      const { latitude, longitude } = pos.coords

      // Insert new log linked to the Job
      const { data, error } = await supabase
        .from('time_logs')
        .insert([
          {
            user_id: (await supabase.auth.getUser()).data.user?.id,
            assignment_id: selectedJob,
            clock_in_loc: `POINT(${longitude} ${latitude})`, // PostGIS format
            clock_in_time: new Date().toISOString(),
          },
        ])
        .select()

      if (error) throw error
      
      if (data) {
        setActiveLogId(data[0].id)
        setStatus('Clocked In Successfully!')
      }
    } catch (err: any) {
      alert('Error: ' + err.message)
      setStatus('Failed.')
    } finally {
      setLoading(false)
    }
  }

  // 3. Clock Out Function
  const handleClockOut = async () => {
    if (!activeLogId) return
    setLoading(true)
    setStatus('Finalizing Location...')

    try {
      const pos = await getPosition()
      const { latitude, longitude } = pos.coords

      // Update the existing log with End Time and End Location
      const { error } = await supabase
        .from('time_logs')
        .update({
          clock_out_time: new Date().toISOString(),
          clock_out_loc: `POINT(${longitude} ${latitude})`,
        })
        .eq('id', activeLogId)

      if (error) throw error
      setStatus('Clocked Out. Good job!')
      setActiveLogId(null)
      setSelectedJob('')
    } catch (err: any) {
      alert('Error: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  // 4. Simple Login (For testing purposes)
  const handleLogin = async () => {
    // This is a temporary dummy login to test RLS. 
    // In production, you will use a real Email/Password form.
    const email = prompt("Enter test email:")
    const password = prompt("Enter test password:")
    if(email && password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) alert(error.message)
        else alert("Logged in!")
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-8 bg-gray-100">
      <h1 className="text-2xl font-bold mb-6 text-black">Worker Check-In</h1>

      <div className="w-full max-w-md bg-white p-6 rounded-lg shadow-md space-y-4">
        
        {/* Job Selection */}
        <div>
            <label className="block text-sm font-medium text-gray-700">Select Job/Route</label>
            <select 
                className="mt-1 block w-full p-2 border border-gray-300 rounded-md text-black"
                value={selectedJob}
                onChange={(e) => setSelectedJob(e.target.value)}
                disabled={!!activeLogId} // Lock selection while working
            >
                <option value="">-- Choose Assignment --</option>
                {assignments.map(job => (
                    <option key={job.id} value={job.id}>{job.title}</option>
                ))}
            </select>
        </div>

        {/* Status Display */}
        {status && <div className="p-2 bg-blue-50 text-blue-700 rounded text-center">{status}</div>}

        {/* Buttons */}
        <div className="flex flex-col gap-3">
            {!activeLogId ? (
                <button
                    onClick={handleClockIn}
                    disabled={loading}
                    className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded disabled:opacity-50"
                >
                    {loading ? 'Processing...' : 'START JOB (Check In)'}
                </button>
            ) : (
                <button
                    onClick={handleClockOut}
                    disabled={loading}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded disabled:opacity-50"
                >
                    {loading ? 'Processing...' : 'FINISH JOB (Check Out)'}
                </button>
            )}

             <button onClick={handleLogin} className="text-xs text-gray-500 underline mt-4">
                Login (Test)
            </button>
        </div>
      </div>
    </main>
  )
}
