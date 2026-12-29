import test from 'node:test'
import assert from 'node:assert/strict'
import { youtubePostVideo } from '../lib/post-video.ts'
test('recognized video formats embed only an extracted video id', () => {
 for(const url of ['https://youtu.be/XeMiRbbCrFg','https://www.youtube.com/watch?v=XeMiRbbCrFg&list=anything','https://youtube.com/shorts/XeMiRbbCrFg','https://youtube.com/live/XeMiRbbCrFg']) {
  assert.equal(youtubePostVideo('Watch: '+url).embed,'https://www.youtube-nocookie.com/embed/XeMiRbbCrFg')
 }
})
test('untrusted hosts, credentials, malformed ids and iframe markup are not embedded', () => {
 for(const url of ['https://youtube.com.evil.example/watch?v=XeMiRbbCrFg','https://user@youtube.com/watch?v=XeMiRbbCrFg','javascript:alert(1)','https://youtu.be/invalid','<iframe src="https://evil.example/embed/test"></iframe>']) assert.equal(youtubePostVideo(url),null)
})
