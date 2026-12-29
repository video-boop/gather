'use client'

import { useState } from 'react'
import Image from 'next/image'
import './post-video.css'
import { youtubePostVideo } from '@/lib/post-video'

export default function PostVideo({ body }: { body: string }) {
  const video = youtubePostVideo(body)
  const [playing, setPlaying] = useState(false)
  const [thumbnailFailed, setThumbnailFailed] = useState(false)
  if (!video) return null
  return <div className="post-video">
    {playing ? <iframe src={video.embed} title="YouTube video shared in this post" allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="post-video-player" /> :
      <button type="button" onClick={() => setPlaying(true)} className="post-video-preview" aria-label="Play YouTube video">
        {!thumbnailFailed && <Image src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="YouTube video thumbnail" width={480} height={360} unoptimized onError={() => setThumbnailFailed(true)} className="post-video-thumbnail" />}
        <span className="post-video-play" aria-hidden="true">▶</span>
        <span className="post-video-caption">Play YouTube video</span>
      </button>}
    <a href={video.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>Watch on YouTube ↗</a>
  </div>
}
