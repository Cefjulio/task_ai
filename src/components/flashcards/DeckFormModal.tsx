import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { ImagePlus, Loader2, Plus, Trash2 } from 'lucide-react';
import { useTaskStore } from '@/store/taskStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { Deck } from '@/types/Flashcard';
import { DUO_COLORS } from '@/utils/duoColors';
import { unglueSpaces } from '@/utils/htmlUtils';
import { cn } from '@/components/ui/Button';
import { RichEditor } from './RichEditor';
import { uploadImage } from './images';
import { DuoButton, FlashModal, fieldLabel, isBlank, quietButton, textField } from './ui';

const TAG_COLORS = ['bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-orange-500', 'bg-pink-500', 'bg-cyan-500'];

export const DeckFormModal: React.FC<{ deck: Deck | null; onClose: () => void; onSaved: (deck: Deck) => void }> = ({ deck, onClose, onSaved }) => {
    const tags = useTaskStore(s => s.tags);
    const addTag = useTaskStore(s => s.addTag);
    const decks = useFlashcardStore(s => s.decks);
    const saveDeck = useFlashcardStore(s => s.saveDeck);
    const categories = [...new Set(decks.map(d => d.category).filter(Boolean))].sort();

    const [draft, setDraft] = useState<Deck>(() => deck ?? {
        id: uuidv4(),
        title: '',
        description: '',
        category: '',
        tags: [],
        coverUrl: '',
        emoji: '🃏',
        color: DUO_COLORS[decks.length % DUO_COLORS.length].name,
        createdAt: new Date().toISOString(),
        lastPlayedAt: null,
    });
    const [newTag, setNewTag] = useState('');
    const [uploading, setUploading] = useState(false);
    const [dirty, setDirty] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);

    const change = (patch: Partial<Deck>) => { setDraft(d => ({ ...d, ...patch })); setDirty(true); };
    const close = () => { if (!dirty || window.confirm('Discard your changes to this deck?')) onClose(); };

    const addCover = async (file: File | undefined) => {
        if (!file) return;
        setUploading(true);
        try {
            change({ coverUrl: await uploadImage(file) });
        } catch (e: any) {
            toast.error(`Couldn’t add the picture: ${e.message}`);
        } finally {
            setUploading(false);
        }
    };

    const createTag = () => {
        const name = newTag.trim();
        if (!name) return;
        const existing = tags.find(t => t.name.toLowerCase() === name.toLowerCase());
        if (!existing) addTag({ name, color: TAG_COLORS[tags.length % TAG_COLORS.length] });
        const tag = existing ?? useTaskStore.getState().tags.find(t => t.name === name);
        if (tag && !draft.tags.includes(tag.id)) change({ tags: [...draft.tags, tag.id] });
        setNewTag('');
    };

    const save = () => {
        if (isBlank(draft.title)) {
            toast.error('Give the deck a title first');
            return;
        }
        const saved = { ...draft, title: unglueSpaces(draft.title), description: unglueSpaces(draft.description), category: draft.category.trim() };
        void saveDeck(saved);
        onSaved(saved);
    };

    return (
        <FlashModal
            title={deck ? 'Edit deck' : 'New deck'}
            onClose={close}
            footer={
                <>
                    <button type="button" className={quietButton} onClick={close}>Cancel</button>
                    <DuoButton color="green" onClick={save} disabled={uploading}>Save deck</DuoButton>
                </>
            }
        >
            <div>
                <span className={fieldLabel}>Title</span>
                <RichEditor short value={draft.title} onChange={title => setDraft(d => ({ ...d, title }))} placeholder="e.g. Spanish verbs 🇪🇸" />
            </div>
            <div>
                <label className={fieldLabel} htmlFor="deck-category">Category</label>
                <input
                    id="deck-category"
                    list="deck-categories"
                    className={textField}
                    value={draft.category}
                    onChange={e => change({ category: e.target.value })}
                    placeholder="e.g. 🌍 Languages"
                />
                <datalist id="deck-categories">{categories.map(c => <option key={c} value={c} />)}</datalist>
            </div>
            <div>
                <span className={fieldLabel}>Description</span>
                <RichEditor short value={draft.description} onChange={description => setDraft(d => ({ ...d, description }))} placeholder="What is this deck about?" />
            </div>

            <div>
                <span className={fieldLabel}>Tags</span>
                <div className="flex flex-wrap gap-2">
                    {tags.map(tag => {
                        const on = draft.tags.includes(tag.id);
                        return (
                            <button
                                key={tag.id}
                                type="button"
                                aria-pressed={on}
                                onClick={() => change({ tags: on ? draft.tags.filter(id => id !== tag.id) : [...draft.tags, tag.id] })}
                                className={cn('rounded-full border-2 px-3 py-1 text-xs font-bold', on ? `${tag.color} border-transparent text-white` : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-300')}
                            >
                                {tag.name}
                            </button>
                        );
                    })}
                </div>
                <div className="mt-2 flex gap-2">
                    <input
                        className={textField}
                        value={newTag}
                        onChange={e => setNewTag(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); createTag(); } }}
                        placeholder="New tag"
                        aria-label="New tag"
                    />
                    <button type="button" className={quietButton} onClick={createTag} disabled={!newTag.trim()}><Plus className="h-4 w-4" /> Add</button>
                </div>
            </div>

            <div>
                <span className={fieldLabel}>Cover picture</span>
                {draft.coverUrl && <img src={draft.coverUrl} alt="Cover" className="mb-2 h-32 w-full rounded-2xl object-cover" />}
                <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className={quietButton} onClick={() => fileInput.current?.click()} disabled={uploading}>
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                        {uploading ? 'Adding…' : draft.coverUrl ? 'Change' : 'Upload'}
                    </button>
                    {draft.coverUrl && <button type="button" className={quietButton} onClick={() => change({ coverUrl: '' })}><Trash2 className="h-4 w-4" /> Remove</button>}
                    <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={e => { void addCover(e.target.files?.[0]); e.target.value = ''; }} />
                    {!draft.coverUrl && (
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-400">
                            or an emoji
                            <input className={cn(textField, '!w-16 text-center text-xl')} value={draft.emoji} onChange={e => change({ emoji: e.target.value })} maxLength={8} />
                        </label>
                    )}
                </div>
            </div>

            <div>
                <span className={fieldLabel}>Colour</span>
                <div className="flex flex-wrap gap-2">
                    {DUO_COLORS.map(color => (
                        <button
                            key={color.name}
                            type="button"
                            aria-label={color.name}
                            aria-pressed={draft.color === color.name}
                            onClick={() => change({ color: color.name })}
                            className={cn('h-9 w-9 rounded-full border-b-4 transition-transform', draft.color === color.name && 'scale-110 ring-4 ring-slate-300 dark:ring-slate-600')}
                            style={{ backgroundColor: color.base, borderColor: color.shade }}
                        />
                    ))}
                </div>
            </div>
        </FlashModal>
    );
};
