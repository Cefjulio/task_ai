import React, { useMemo, useRef, useState } from 'react';
import ReactQuill from 'react-quill-new';
import toast from 'react-hot-toast';
import { ImagePlus, Loader2, Smile } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { uploadImage } from './images';

const EMOJIS = [
    '😀', '😂', '😍', '🤔', '😮', '😢', '😎', '🤓', '👍', '👎', '👏', '🙌',
    '💪', '🧠', '👀', '❤️', '⭐', '🔥', '✨', '🎯', '✅', '❌', '❓', '❗',
    '💡', '📚', '✏️', '📝', '🔑', '⏰', '📅', '💰', '🌍', '🌱', '🌞', '🌙',
    '🐶', '🐱', '🐼', '🦁', '🍎', '🍕', '☕', '🚗', '✈️', '🏠', '⚽', '🎵',
];

const FULL_TOOLBAR = [
    ['bold', 'italic', 'underline', 'strike'],
    [{ color: [] }, { background: [] }],
    [{ list: 'ordered' }, { list: 'bullet' }, { align: [] }],
    [{ header: [1, 2, 3, false] }, 'clean'],
];
const SHORT_TOOLBAR = [['bold', 'italic', 'underline'], [{ color: [] }], ['clean']];

interface RichEditorProps {
    value: string;
    onChange: (html: string) => void;
    placeholder?: string;
    /** A one-line style editor: fewer tools, no pictures. */
    short?: boolean;
}

export const RichEditor: React.FC<RichEditorProps> = ({ value, onChange, placeholder, short }) => {
    const quill = useRef<ReactQuill>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [uploading, setUploading] = useState(false);
    const modules = useMemo(() => ({ toolbar: short ? SHORT_TOOLBAR : FULL_TOOLBAR }), [short]);

    const insert = (put: (editor: any, at: number) => number) => {
        const editor = quill.current?.getEditor() as any;
        if (!editor) return;
        const at = editor.getSelection(true)?.index ?? editor.getLength() - 1;
        editor.setSelection(at + put(editor, at), 0, 'silent');
    };

    const addEmoji = (emoji: string) => {
        setEmojiOpen(false);
        insert((editor, at) => { editor.insertText(at, emoji, 'user'); return emoji.length; });
    };

    const addPicture = async (file: File | undefined) => {
        if (!file) return;
        setUploading(true);
        try {
            const url = await uploadImage(file);
            insert((editor, at) => { editor.insertEmbed(at, 'image', url, 'user'); return 1; });
        } catch (e: any) {
            toast.error(`Couldn’t add the picture: ${e.message}`);
        } finally {
            setUploading(false);
        }
    };

    const tool = 'inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-extrabold text-slate-600 dark:bg-slate-800 dark:text-slate-300';

    return (
        <div>
            <div
                className={cn(
                    'overflow-hidden rounded-xl border-2 border-slate-200 bg-white text-slate-900 dark:border-slate-700 [&_.ql-editor]:!text-slate-900 [&_.ql-editor_img]:max-h-48',
                    short ? '[&_.ql-editor]:!min-h-0' : '[&_.ql-editor]:!min-h-[96px] [&_.ql-editor]:!text-base'
                )}
            >
                {/* Only your own edits count: the editor also rewrites spaces as it opens, which would look like a change */}
                <ReactQuill ref={quill} theme="snow" value={value} onChange={(html, _delta, source) => { if (source === 'user') onChange(html); }} modules={modules} placeholder={placeholder} />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
                {!short && (
                    <>
                        <button type="button" className={tool} onClick={() => fileInput.current?.click()} disabled={uploading}>
                            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                            {uploading ? 'Adding…' : 'Picture'}
                        </button>
                        <input
                            ref={fileInput}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={e => { void addPicture(e.target.files?.[0]); e.target.value = ''; }}
                        />
                    </>
                )}
                <button type="button" className={tool} onClick={() => setEmojiOpen(o => !o)} aria-expanded={emojiOpen}>
                    <Smile className="h-4 w-4" /> Emoji
                </button>
            </div>

            {emojiOpen && (
                <div className="mt-2 flex flex-wrap gap-1 rounded-2xl border-2 border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-800">
                    {EMOJIS.map(emoji => (
                        <button key={emoji} type="button" onMouseDown={e => e.preventDefault()} onClick={() => addEmoji(emoji)} className="h-9 w-9 rounded-lg text-xl hover:bg-slate-100 dark:hover:bg-slate-700">
                            {emoji}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
