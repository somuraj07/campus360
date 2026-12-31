"use client";

import { useState, useCallback } from "react";
import { Image as ImageIcon, Send, X, Loader2 } from "lucide-react";
import { createNewsfeedPost } from "@/lib/api/newsfeed";
import { uploadImage } from "../../../utils/upload";
import { Alert, btnClass, fieldClass } from "../../common/ui";

function getClipboardImageFile(clipboardData: DataTransfer | null): File | null {
  if (!clipboardData?.items?.length) return null;
  const item = Array.from(clipboardData.items).find((i) => i.type.startsWith("image/"));
  if (!item) return null;
  return item.getAsFile();
}

interface CreatePostProps {
  onPublished: () => void;
}

export default function CreatePost({ onPublished }: CreatePostProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!imageFiles.length) return;
    setPhotoUploading(true);
    setError("");
    try {
      const urls: string[] = [];
      for (const file of imageFiles) {
        urls.push(await uploadImage(file, "newsfeed"));
      }
      setPhotoUrls((prev) => [...prev, ...urls]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload image");
    } finally {
      setPhotoUploading(false);
    }
    e.target.value = "";
  }, []);

  const removePhoto = useCallback((index: number) => {
    setPhotoUrls((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handlePaste = useCallback(async (e: React.ClipboardEvent) => {
    const file = getClipboardImageFile(e.clipboardData);
    if (!file) return;
    e.preventDefault();
    setPhotoUploading(true);
    setError("");
    try {
      const url = await uploadImage(file, "newsfeed");
      setPhotoUrls((prev) => [...prev, url]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload image");
    } finally {
      setPhotoUploading(false);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!title.trim() || !description.trim()) {
      setError("Title and description are required");
      return;
    }
    setPosting(true);
    try {
      const { ok, data } = await createNewsfeedPost({
        title: title.trim(),
        description: description.trim(),
        photo: photoUrls[0] || undefined,
        photos: photoUrls,
        mediaUrl: photoUrls[0] || undefined,
      });
      if (!ok) throw new Error(data.message || "Failed to create post");
      setTitle("");
      setDescription("");
      setPhotoUrls([]);
      onPublished();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create post");
    } finally {
      setPosting(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-elev-1" onPaste={handlePaste}>
      <form onSubmit={handleSubmit}>
        <div className="space-y-3 px-5 pt-5">
          <input
            type="text"
            placeholder="Post title"
            aria-label="Post title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${fieldClass} text-[15px] font-medium`}
          />
          <textarea
            placeholder="What would you like to share with parents and staff?"
            aria-label="Post text"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${fieldClass} h-auto resize-none py-2.5`}
          />
          {photoUrls.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {photoUrls.map((url, i) => (
                <div key={url} className="relative">
                  <img src={url} alt={`Attached ${i + 1}`} className="h-24 w-24 rounded-lg border border-line object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
          {error && <Alert tone="error">{error}</Alert>}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line bg-surface/50 px-5 py-3">
          <label className={`${btnClass("ghost", "sm")} cursor-pointer`}>
            {photoUploading ? <Loader2 size={15} className="animate-spin" /> : <ImageIcon size={15} />}
            {photoUploading ? "Uploading…" : "Add photos"}
            <input type="file" accept="image/*" multiple className="hidden" onChange={handleFileSelect} disabled={photoUploading} />
          </label>
          <span className="hidden flex-1 text-xs text-fg-faint sm:block">or paste an image</span>
          <button type="submit" disabled={posting || photoUploading} className={btnClass("primary")}>
            <Send size={15} />
            {posting ? "Publishing…" : "Publish"}
          </button>
        </div>
      </form>
    </section>
  );
}
