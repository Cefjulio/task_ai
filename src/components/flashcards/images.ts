import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/services/supabase/supabaseClient';

const BUCKET = 'flashcards';
const LONGEST_SIDE = 1000;

/** Shrinks a photo before uploading it (phone pictures are far bigger than a card needs). */
const compress = async (file: Blob): Promise<Blob> => {
    if (file.type === 'image/gif') return file; // redrawing would freeze the animation
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const small = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
        return small && small.size < file.size ? small : file;
    } catch {
        return file;
    }
};

export async function uploadImage(file: Blob): Promise<string> {
    if (!file.type.startsWith('image/')) throw new Error('That file is not a picture.');
    const blob = await compress(file);
    const extension = blob.type.split('/')[1]?.replace('svg+xml', 'svg') || 'png';
    const { data, error } = await supabase.storage.from(BUCKET).upload(`${uuidv4()}.${extension}`, blob, { contentType: blob.type, upsert: false });
    if (error) throw new Error(error.message);
    return supabase.storage.from(BUCKET).getPublicUrl(data.path).data.publicUrl;
}

/** Pictures pasted into the editor arrive embedded in the text; move them to storage so cards stay small. */
export async function uploadEmbedded(html: string): Promise<string> {
    const embedded = [...new Set(html.match(/data:image\/[^"']+/g) ?? [])];
    let out = html;
    for (const source of embedded) {
        const blob = await (await fetch(source)).blob();
        out = out.split(source).join(await uploadImage(blob));
    }
    return out;
}
