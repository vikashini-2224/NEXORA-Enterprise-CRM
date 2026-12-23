import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface ChatRow {
  id: string
  content: string
  created_at: string
  sender_id: string | null
}

export function ChatPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')

  const { data: messages = [] } = useQuery({
    queryKey: ['chat', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('id, content, created_at, sender_id')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: true })
        .limit(50)
      if (error) throw error
      return data as ChatRow[]
    },
  })

  useEffect(() => {
    if (!activeOrg?.id) return
    const channel = supabase
      .channel(`org-chat-${activeOrg.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `org_id=eq.${activeOrg.id}` },
        () => queryClient.invalidateQueries({ queryKey: ['chat', activeOrg.id] })
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [activeOrg?.id, queryClient])

  const sendMessage = useMutation({
    mutationFn: async () => {
      if (!activeOrg || !user || !message.trim()) return
      const { error } = await supabase.from('chat_messages').insert({
        org_id: activeOrg.id,
        sender_id: user.id,
        content: message.trim(),
        created_by: user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      setMessage('')
      queryClient.invalidateQueries({ queryKey: ['chat', activeOrg?.id] })
    },
  })

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Team Chat</h1>
        <p className="text-sm text-muted-foreground">Realtime workspace channel (#general)</p>
      </div>

      <Card className="flex flex-1 flex-col overflow-hidden">
        <CardContent className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground">
              No messages yet. Start the conversation!
            </p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="rounded-md border bg-muted/30 p-3">
                <p className="text-sm">{m.content}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {new Date(m.created_at).toLocaleTimeString()}
                </p>
              </div>
            ))
          )}
        </CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendMessage.mutate()
          }}
          className="flex gap-2 border-t p-3"
        >
          <Input
            placeholder="Message #general..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <Button type="submit" disabled={sendMessage.isPending}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  )
}
