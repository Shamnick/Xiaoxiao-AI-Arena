import { buildPollRequest } from '@/studio/requests'
import { videoSample } from '../samples'
import { json, L, MEDIA_PERMISSION, MODEL, P, PROMPT, type DocSection } from '../types'

const OWN_KEY = L('只能用提交任务的那个密钥查询和下载。', 'Only the key that submitted the task can check or download it.')

export const VIDEO_SECTION: DocSection = {
  id: 'video',
  title: L('视频', 'Video'),
  intro: L('视频都是先提交、再查询。大多数模型用 /v1/videos，但各家的参数名不同，先在下面选好模型系列。', 'Every video is submitted first and polled later. Most models use /v1/videos, but field names differ, so pick your family below first.'),
  guide: 'video',
  endpoints: [
    {
      id: 'video-create', studio: 'video',
      title: L('创建视频', 'Create a video'),
      desc: L('大多数视频模型共用的任务接口。', 'The task endpoint shared by most video models.'),
      group: L('OpenAI 或组合分组，且分组里有启用了视频任务能力的账号。', 'OpenAI or composite groups that include an account with video tasks enabled.'),
      billing: L('首次查询到完成时计费，失败的任务不收费。', 'Charged when the task is first seen as completed. Failed tasks are free.'),
      spec: videoSample('openai-video', 'wan3.0-video'), aliases: ['/videos'],
      params: [
        MODEL, PROMPT,
        P('metadata', 'object', '生成参数，按模型原样转发。HappyWan 和 Wan 用 resolution、ratio、duration、audio 和 media；Kling 用 output_config 和 file_infos；Seedance 用 resolution、ratio、duration 和 generate_audio。', 'Settings, forwarded unchanged. HappyWan and Wan use resolution, ratio, duration, audio and media. Kling uses output_config and file_infos. Seedance uses resolution, ratio, duration and generate_audio.'),
        P('content', 'array', 'Seedance 的素材列表，每项用 role 注明用途：first_frame、last_frame、reference_image 等。', 'Seedance media. Each item states its role: first_frame, last_frame, reference_image and so on.'),
        P('images', 'array', 'MiniMax H3 的图片：1 张是首帧，2 张是首尾帧，3 张起是参考图。', 'MiniMax H3 images: one is the first frame, two are first and last, three or more are references.'),
        P('input_reference', 'string | array', 'Muse、Omni 和 Sora 类模型的首帧图片。', 'First frame for Muse, Omni and Sora-style models.'),
        P('duration / seconds', 'integer | string', '时长，单位为秒。字段名因模型而异。', 'Length in seconds. The field name depends on the model.')
      ],
      fields: [
        P('id', 'string', '任务编号，查询时使用。', 'Task ID, used when polling.'),
        P('status', 'string', '刚提交时通常是 queued。', 'Usually queued right after submitting.')
      ],
      response: json({ id: 'task_…', object: 'video', model: 'wan3.0-video', status: 'queued', progress: 0, created_at: 1767000000 }),
      notes: [
        MEDIA_PERMISSION,
        L('只接受 JSON。图片可以用网址或 data URL，Kling 和 PixVerse 只接受公开网址。', 'JSON only. Images can be URLs or data URLs, but Kling and PixVerse accept public URLs only.')
      ]
    },
    {
      id: 'video-poll',
      title: L('查询和下载视频', 'Check and download a video'),
      desc: L('status 为 completed 时，从 video_url 下载。', 'When status is completed, download from video_url.'),
      spec: buildPollRequest('openai-video', 'TASK_ID'), aliases: ['/videos/{id}'],
      fields: [
        P('status', 'string', '依次为 queued、in_progress，最后是 completed 或 failed。', 'Moves through queued and in_progress, then ends as completed or failed.'),
        P('progress', 'integer', '进度，0 到 100。', 'Progress from 0 to 100.'),
        P('video_url', 'string', '下载地址，指向本站，下载时同样需要带上密钥。', 'Download address on this site. It needs the key too.')
      ],
      response: json({ id: 'TASK_ID', object: 'video', model: 'wan3.0-video', status: 'completed', progress: 100, seconds: '5', video_url: '/v1/videos/TASK_ID/content' }),
      related: [{ method: 'GET', path: '/v1/videos/{id}/content', desc: L('下载视频文件', 'Download the video file') }],
      notes: [OWN_KEY]
    },
    {
      id: 'video-grok', studio: 'video',
      title: L('Grok 视频', 'Grok video'),
      desc: L('Grok 原生格式，用文字、首帧图片或参考图生成视频。', 'The native Grok format. Create video from text, a first frame or reference images.'),
      group: L('Grok 或组合分组。', 'Grok or composite groups.'),
      spec: videoSample('grok-video', 'grok-imagine-video'), aliases: ['/v1/videos', '/videos/generations'],
      params: [
        MODEL, PROMPT,
        P('image', 'object', '首帧图片：{"url":"网址或 data URL"}。', 'First frame: {"url":"URL or data URL"}.'),
        P('reference_images', 'array', '参考图列表，每项格式与 image 相同，最多 7 张。', 'Up to 7 reference images, each in the same form as image.'),
        P('duration', 'integer', '时长，单位为秒。', 'Length in seconds.'),
        P('aspect_ratio', 'string', '画面比例，例如 16:9。', 'Aspect ratio, such as 16:9.'),
        P('resolution', 'string', '清晰度，例如 480p、720p。', 'Resolution, such as 480p or 720p.')
      ],
      fields: [P('request_id', 'string', '任务编号，查询时使用。', 'Task ID, used when polling.')],
      response: json({ request_id: '…' }),
      notes: [MEDIA_PERMISSION]
    },
    {
      id: 'video-grok-edit', studio: 'video',
      title: L('修改和延长 Grok 视频', 'Edit or extend a Grok video'),
      desc: L('按描述修改已有视频，或接着往下生成。查询方式与 Grok 视频相同。', 'Change an existing video, or continue it. Poll the same way as other Grok videos.'),
      group: L('Grok 分组，不支持组合分组。', 'Grok groups only. Composite groups are not supported.'),
      spec: videoSample('grok-video', 'grok-imagine-video', 'edit'), aliases: ['/videos/edits'],
      params: [
        MODEL, PROMPT,
        P('video', 'object', '原视频：{"url":"网址或 data URL"}。', 'The source video: {"url":"URL or data URL"}.', true),
        P('duration', 'integer', '延长时使用，单位为秒。', 'For extensions: length in seconds.')
      ],
      response: json({ request_id: '…' }),
      related: [{ method: 'POST', path: '/v1/videos/extensions', desc: L('延长视频，另外可以传 duration', 'Extend a video. Also takes duration') }]
    },
    {
      id: 'video-status',
      title: L('查询 Grok 视频', 'Check a Grok video'),
      desc: L('status 为 done 时，视频地址在 video.url。', 'When status is done, the video is at video.url.'),
      spec: buildPollRequest('grok-video', 'REQUEST_ID'),
      fields: [
        P('status', 'string', 'pending 表示还在生成，done 表示完成。', 'pending while it runs, done when finished.'),
        P('video.url', 'string', '下载地址，指向本站，下载时同样需要带上密钥。', 'Download address on this site. It needs the key too.')
      ],
      response: json({ status: 'done', model: 'grok-imagine-video', video: { url: '/v1/videos/REQUEST_ID/content', duration: 5 } }),
      notes: [OWN_KEY]
    },
    {
      id: 'video-seedance', studio: 'video',
      title: L('Seedance 火山方舟格式', 'Seedance in Ark format'),
      desc: L('火山方舟原生任务格式，支持首尾帧和多种参考素材。火山方舟 SDK 把地址改成本站的 /api/v3 就能用。', 'The native Volcengine Ark task format, with first and last frames and mixed references. Point the Ark SDK at /api/v3 on this site.'),
      group: L('OpenAI 或组合分组，且分组里有启用了 Seedance 能力的账号。', 'OpenAI or composite groups that include an account with Seedance enabled.'),
      billing: L('首次查询到 succeeded 时，按视频 Token 计费，失败的任务不收费。', 'Billed by video tokens when first seen as succeeded. Failed tasks are free.'),
      spec: videoSample('seedance', 'doubao-seedance-2-0'),
      aliases: ['/v3/contents/generations/tasks', '/v1/contents/generations/tasks', '/contents/generations/tasks'],
      params: [
        MODEL,
        P('content', 'array', '文字和素材。图片写成 {"type":"image_url","image_url":{"url":"…"},"role":"first_frame"}，role 还可以是 last_frame 或 reference_image；视频和音频用 video_url、audio_url。', 'Text and media. Images use {"type":"image_url","image_url":{"url":"…"},"role":"first_frame"}. The role can also be last_frame or reference_image. Video and audio use video_url and audio_url.', true),
        P('ratio', 'string', '画面比例，adaptive 表示跟随素材。', 'Aspect ratio. adaptive follows the source.'),
        P('resolution', 'string', '清晰度，例如 720p。', 'Resolution, such as 720p.'),
        P('duration', 'integer', '时长，单位为秒。', 'Length in seconds.'),
        P('generate_audio', 'boolean', '是否生成声音，取决于模型。', 'Whether to generate sound, if the model supports it.')
      ],
      fields: [P('id', 'string', '任务编号，查询时使用。', 'Task ID, used when polling.')],
      response: json({ id: 'cgt-…' }),
      related: [
        { method: 'GET', path: '/api/v3/contents/generations/tasks/{id}', desc: L('查询任务，status 为 succeeded 时视频地址在 content.video_url', 'Check a task. When status is succeeded, the video is at content.video_url') },
        { method: 'DELETE', path: '/api/v3/contents/generations/tasks/{id}', desc: L('取消或删除任务', 'Cancel or delete a task') }
      ],
      notes: [
        MEDIA_PERMISSION,
        L('任务默认只能查询 24 小时，请及时查询和下载。', 'Tasks can be checked for 24 hours by default, so poll and download in time.')
      ]
    }
  ]
}
