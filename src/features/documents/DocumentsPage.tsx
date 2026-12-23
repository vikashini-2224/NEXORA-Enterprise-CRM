import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FileText, Upload } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/features/auth/AuthContext'
import { Card, CardContent } from '@/components/ui/card'

interface DocRow {
  id: string
  name: string
  size_bytes: number
  created_at: string
}

export function DocumentsPage() {
  const { activeOrg, user } = useAuth()
  const queryClient = useQueryClient()

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ['documents', activeOrg?.id],
    enabled: !!activeOrg?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('documents')
        .select('id, name, size_bytes, created_at')
        .eq('org_id', activeOrg!.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as DocRow[]
    },
  })

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !activeOrg || !user) return
    const path = `${activeOrg.id}/${Date.now()}-${file.name}`

    const { error: uploadError } = await supabase.storage.from('org-documents').upload(path, file)
    if (uploadError) {
      toast.error(uploadError.message)
      return
    }

    const { error: dbError } = await supabase.from('documents').insert({
      org_id: activeOrg.id,
      name: file.name,
      storage_path: path,
      mime_type: file.type,
      size_bytes: file.size,
      created_by: user.id,
    })
    if (dbError) {
      toast.error(dbError.message)
      return
    }
    toast.success('Document uploaded')
    queryClient.invalidateQueries({ queryKey: ['documents', activeOrg.id] })
    e.target.value = ''
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          <p className="text-sm text-muted-foreground">
            Securely store and share files via Supabase Storage.
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90">
          <Upload className="h-4 w-4" />
          Upload File
          <input type="file" className="hidden" onChange={handleUpload} />
        </label>
      </div>

      <Card>
        <CardContent className="divide-y p-0">
          {isLoading ? (
            <p className="p-6 text-center text-sm text-muted-foreground">Loading documents...</p>
          ) : docs.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No documents uploaded.</p>
          ) : (
            docs.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">{doc.name}</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {Math.round(doc.size_bytes / 1024)} KB
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
