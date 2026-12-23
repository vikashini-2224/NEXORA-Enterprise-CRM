import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Clock, Plus } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

interface MeetingRow {
  id: string
  title: string
  meeting_type: string
  start_time: string
  status: string
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function CalendarPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [startTime, setStartTime] = useState('')
  const [meetingType, setMeetingType] = useState('video')
  const today = new Date()
  const [selectedDay, setSelectedDay] = useState(today.getDate())

  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ['meetings', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('meetings')
        .select('id, title, meeting_type, start_time, status')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('start_time', { ascending: true })
      if (error) throw error
      return data as MeetingRow[]
    },
  })

  const createMeeting = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('meetings').insert({
        org_id: activeOrg.id,
        title,
        meeting_type: meetingType,
        start_time: new Date(startTime).toISOString(),
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Event scheduled')
      setTitle('')
      setStartTime('')
      queryClient.invalidateQueries({ queryKey: ['meetings', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  const firstDayOffset = new Date(today.getFullYear(), today.getMonth(), 1).getDay()
  const monthLabel = today.toLocaleString('default', { month: 'long', year: 'numeric' })

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>
          <p className="text-sm text-muted-foreground">Manage your schedule and client meetings.</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Month Calendar Grid (matching PDF Page 6) */}
        <Card className="rounded-xl border-none shadow-sm lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">{monthLabel}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-muted-foreground">
              {WEEKDAYS.map((d, i) => (
                <div key={i} className="py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-2 text-center text-sm">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                const isSelected = day === selectedDay
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`flex h-10 items-center justify-center rounded-lg font-medium transition-colors ${
                      isSelected
                        ? 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm'
                        : 'hover:bg-muted'
                    }`}
                  >
                    {day}
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Right: Schedule & Quick Add */}
        <Card className="rounded-xl border-none shadow-sm lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">
              Schedule ({today.toLocaleString('default', { month: 'short' })} {selectedDay})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5">
              {isLoading ? (
                <p className="text-xs text-muted-foreground">Loading schedule...</p>
              ) : meetings.length === 0 ? (
                <p className="text-xs text-muted-foreground">No events scheduled.</p>
              ) : (
                meetings.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg border-l-4 border-l-indigo-500 bg-muted/40 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{m.title}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {new Date(m.start_time).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <Badge variant="secondary" className="capitalize">
                      {m.meeting_type.replace('_', ' ')}
                    </Badge>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (title && startTime) createMeeting.mutate()
              }}
              className="space-y-2.5 border-t pt-4"
            >
              <Input
                placeholder="Event title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <div className="flex gap-2">
                <Input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                  className="flex-1"
                />
                <select
                  value={meetingType}
                  onChange={(e) => setMeetingType(e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="video">Video</option>
                  <option value="call">Call</option>
                  <option value="in_person">In Person</option>
                  <option value="follow_up">Follow-up</option>
                </select>
              </div>
              <Button
                type="submit"
                disabled={createMeeting.isPending}
                className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 text-white"
              >
                <Plus className="h-4 w-4" />
                Add event
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
