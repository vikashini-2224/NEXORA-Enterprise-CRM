import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2, Circle, Plus } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

interface TaskRow {
  id: string
  title: string
  status: 'todo' | 'in_progress' | 'in_review' | 'completed'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  due_date: string | null
}

export function TasksPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium')
  const [dueDate, setDueDate] = useState('')

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('id, title, status, priority, due_date')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as TaskRow[]
    },
  })

  const createTask = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user) return
      const { error } = await supabase.from('tasks').insert({
        org_id: activeOrg.id,
        title,
        priority,
        due_date: dueDate || null,
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Task added')
      setTitle('')
      setDueDate('')
      queryClient.invalidateQueries({ queryKey: ['tasks', activeOrg?.id] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const toggleTask = useMutation({
    mutationFn: async (task: TaskRow) => {
      const nextStatus = task.status === 'completed' ? 'todo' : 'completed'
      const { error } = await supabase.from('tasks').update({ status: nextStatus }).eq('id', task.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks', activeOrg?.id] }),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <p className="text-sm text-muted-foreground">Track follow-ups, deliverables, and due dates.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Add Task</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (title) createTask.mutate()
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <Input
              placeholder="Task title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="flex-1"
            />
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="sm:w-44"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskRow['priority'])}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <Button type="submit" disabled={createTask.isPending}>
              <Plus className="h-4 w-4" />
              Add Task
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="divide-y p-0">
          {isLoading ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No tasks yet.</p>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="flex items-center justify-between px-4 py-3">
                <button
                  type="button"
                  onClick={() => toggleTask.mutate(task)}
                  className="flex items-center gap-3 text-left"
                >
                  {task.status === 'completed' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                  <span
                    className={
                      task.status === 'completed' ? 'text-sm line-through text-muted-foreground' : 'text-sm font-medium'
                    }
                  >
                    {task.title}
                  </span>
                </button>
                <div className="flex items-center gap-2">
                  {task.due_date && (
                    <span className="text-xs text-muted-foreground">
                      Due {new Date(task.due_date).toLocaleDateString()}
                    </span>
                  )}
                  <Badge variant="outline" className="capitalize">
                    {task.priority}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
