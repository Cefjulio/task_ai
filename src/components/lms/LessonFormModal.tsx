import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, Link as LinkIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { Lesson, MaterialType } from '@/types/Lms';
import { useLmsStore } from '@/store/lmsStore';
import { DUO } from '@/utils/duoColors';
import { unglueSpaces } from '@/utils/htmlUtils';
import { MATERIALS, MATERIAL_ORDER } from './materials';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

interface LessonFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    courseId: string;
    lessonToEdit: Lesson | null;
    /** For a new page: put it right after this one (otherwise it goes at the end). */
    insertAfterId?: string | null;
}

const titleModules = {
    toolbar: [['bold', 'italic', 'underline'], ['clean']],
};
const contentModules = {
    toolbar: [
        [{ header: [1, 2, 3, false] }],
        ['bold', 'italic', 'underline', 'strike'],
        [{ color: [] }, { background: [] }],
        [{ list: 'ordered' }, { list: 'bullet' }, { align: [] }],
        ['link', 'clean'],
    ],
};

// The editing surface is always white, so its text must stay dark even in dark mode
const paperEditor = 'overflow-hidden rounded-xl border-2 border-[#E5E5E5] bg-white text-slate-900 [&_.ql-editor]:!text-slate-900';

export const LessonFormModal: React.FC<LessonFormModalProps> = ({ isOpen, onClose, courseId, lessonToEdit, insertAfterId }) => {
    const { addLesson, updateLesson } = useLmsStore();

    const [title, setTitle] = useState(lessonToEdit?.title ?? '');
    const [content, setContent] = useState(lessonToEdit?.content ?? '');
    const [resourceUrl, setResourceUrl] = useState(lessonToEdit?.resourceUrl ?? '');
    const [materialType, setMaterialType] = useState<MaterialType | null>(lessonToEdit?.materialType ?? null);
    // Only what you actually typed in gets saved: the editor re-formats HTML just by loading it,
    // and that must not rewrite a page you didn't touch.
    const [touched, setTouched] = useState({ title: false, content: false, resourceUrl: false, materialType: false });

    const isEditing = !!lessonToEdit;
    const dirty = touched.title || touched.content || touched.resourceUrl || touched.materialType;
    // Quill needs non-empty HTML to consider the field "filled" — strip tags to check for real text.
    const titleIsEmpty = title.replace(/<(.|\n)*?>/g, '').trim().length === 0;

    const requestClose = useCallback(() => {
        if (dirty && !window.confirm('Discard your changes to this page?')) return;
        onClose();
    }, [dirty, onClose]);

    const save = useCallback(() => {
        if (titleIsEmpty) {
            toast.error('Give the page a title first');
            return;
        }
        if (lessonToEdit) {
            if (dirty) {
                updateLesson(lessonToEdit.id, {
                    ...(touched.title && { title: unglueSpaces(title) }),
                    ...(touched.content && { content: unglueSpaces(content) }),
                    ...(touched.resourceUrl && { resourceUrl: resourceUrl.trim() }),
                    ...(touched.materialType && { materialType }),
                });
                toast.success('Page saved');
            }
        } else {
            addLesson(
                { title: unglueSpaces(title), content: unglueSpaces(content), resourceUrl: resourceUrl.trim(), materialType, courseId },
                insertAfterId
            );
            toast.success('Page added');
        }
        onClose();
    }, [titleIsEmpty, lessonToEdit, dirty, touched, title, content, resourceUrl, materialType, courseId, insertAfterId, addLesson, updateLesson, onClose]);

    // Ctrl/Cmd + S saves, Escape closes (asking first if there are changes)
    const keys = useRef({ save, requestClose });
    keys.current = { save, requestClose };
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                keys.current.save();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                keys.current.requestClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    if (!isOpen) return null;

    const label = 'mb-2 block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400';

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                    onClick={requestClose}
                />

                <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-label={isEditing ? 'Edit page' : 'New page'}
                    initial={{ scale: 0.95, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 20 }}
                    className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900"
                >
                    <div className="flex flex-none items-center justify-between border-b-2 border-[#E5E5E5] px-5 py-4 dark:border-slate-800">
                        <h2 className="text-lg font-black uppercase tracking-tight text-[#4B4B4B] dark:text-slate-100">
                            {isEditing ? 'Edit page' : 'New page'}
                        </h2>
                        <button
                            type="button"
                            onClick={requestClose}
                            aria-label="Close"
                            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6">
                        <div>
                            <span className={label}>Title</span>
                            <div className={`${paperEditor} [&_.ql-editor]:!min-h-0`}>
                                <ReactQuill
                                    theme="snow"
                                    defaultValue={lessonToEdit?.title ?? ''}
                                    onChange={(value, _delta, source) => {
                                        setTitle(value);
                                        if (source === 'user') setTouched(t => ({ ...t, title: true }));
                                    }}
                                    modules={titleModules}
                                    placeholder="What's this page about?"
                                />
                            </div>
                        </div>

                        <fieldset>
                            <legend className={label}>
                                Material type <span className="font-bold normal-case tracking-normal text-slate-400">(optional — tap again to clear)</span>
                            </legend>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {MATERIAL_ORDER.map(type => {
                                    const { label: name, Icon, base, shade } = MATERIALS[type];
                                    const selected = materialType === type;
                                    return (
                                        <button
                                            key={type}
                                            type="button"
                                            aria-pressed={selected}
                                            onClick={() => {
                                                setMaterialType(selected ? null : type);
                                                setTouched(t => ({ ...t, materialType: true }));
                                            }}
                                            className="flex items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#E5E5E5] px-2 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-500 transition-all active:translate-y-0.5 active:border-b-2 dark:border-slate-700 dark:text-slate-300"
                                            style={selected ? { backgroundColor: base, borderColor: shade, color: '#fff' } : undefined}
                                        >
                                            <Icon className="h-4 w-4 shrink-0" style={selected ? undefined : { color: base }} />
                                            {name}
                                        </button>
                                    );
                                })}
                            </div>
                        </fieldset>

                        <div>
                            <span className={label}>Page content</span>
                            <div
                                className={`${paperEditor} [&_.ql-container]:!h-[46vh] [&_.ql-container]:!min-h-[240px] [&_.ql-editor]:!h-full [&_.ql-editor]:!overflow-y-auto [&_.ql-editor]:!text-[15px]`}
                            >
                                <ReactQuill
                                    theme="snow"
                                    defaultValue={lessonToEdit?.content ?? ''}
                                    onChange={(value, _delta, source) => {
                                        setContent(value);
                                        if (source === 'user') setTouched(t => ({ ...t, content: true }));
                                    }}
                                    modules={contentModules}
                                    placeholder="Write or paste what this page says…"
                                />
                            </div>
                        </div>

                        <div>
                            <label className={`${label} flex items-center gap-2`} htmlFor="page-resource">
                                <LinkIcon className="h-4 w-4" /> Gemini NotebookLM link
                            </label>
                            <input
                                id="page-resource"
                                type="text"
                                value={resourceUrl}
                                onChange={e => {
                                    setResourceUrl(e.target.value);
                                    setTouched(t => ({ ...t, resourceUrl: true }));
                                }}
                                placeholder="https://notebooklm.google.com/notebook/..."
                                className="w-full rounded-xl border-2 border-[#E5E5E5] bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#1CB0F6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="flex flex-none items-center justify-end gap-3 border-t-2 border-[#E5E5E5] px-5 py-4 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={requestClose}
                            className="rounded-2xl px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={save}
                            disabled={titleIsEmpty}
                            title="Ctrl + S"
                            className="flex items-center gap-2 rounded-2xl border-b-4 px-7 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition-all active:translate-y-0.5 active:border-b-2 disabled:opacity-50"
                            style={{ backgroundColor: DUO.feather, borderColor: DUO.featherShade }}
                        >
                            <Save className="h-4 w-4" />
                            {isEditing ? 'Save page' : 'Add page'}
                        </button>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
