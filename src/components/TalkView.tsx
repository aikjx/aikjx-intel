import { useState } from 'react'
import { MessageSquarePlus, ThumbsUp, User } from 'lucide-react'
import type { DiscussionNote } from '../types/intel'

interface TalkViewProps {
  notes: DiscussionNote[]
  targets: Array<{ id: string; title: string }>
  onAddNote: (targetId: string, author: string, content: string) => void
  onUpvote: (id: string) => void
}

export function TalkView({ notes, targets, onAddNote, onUpvote }: TalkViewProps) {
  const [targetId, setTargetId] = useState(targets[0]?.id ?? '')
  const [author, setAuthor] = useState('技术访客')
  const [content, setContent] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim() || !targetId) return
    onAddNote(targetId, author.trim() || '匿名工程师', content.trim())
    setContent('')
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            实测反馈与技术交流区
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            围绕具体变更、开源工具踩坑或数理推导交流一手实测经验（演示环境已自动持久化到本地浏览器）。
          </p>
        </div>

        <div className="space-y-3">
          {notes.map((note) => (
            <div
              key={note.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <User className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {note.author}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">
                    {note.role}
                  </span>
                </div>
                <span className="font-mono text-[11px]">{note.createdAt}</span>
              </div>

              <div className="mt-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                关联主题：{note.targetTitle}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {note.content}
              </p>

              <div className="mt-3 flex justify-end">
                <button
                  onClick={() => onUpvote(note.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
                >
                  <ThumbsUp className="h-3.5 w-3.5" /> 有帮助 ({note.votes})
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5">
        <form
          onSubmit={handleSubmit}
          className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <MessageSquarePlus className="h-4 w-4 text-indigo-500" />
            提交实测笔记 / 提问
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              关联情报或知识点
            </label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              署名
            </label>
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              实测经验 / 避坑记录 / 疑问
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="例如：在 RTX 3080 16GB 上开启 --enable-prefix-caching 后，多轮 Agent 首字延迟降幅明显..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            发布实测记录
          </button>
        </form>
      </div>
    </div>
  )
}
