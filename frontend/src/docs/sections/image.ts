import { buildPollRequest } from '@/studio/requests'
import { imageSample, PHOTO } from '../samples'
import { json, L, MEDIA_PERMISSION, MODEL, P, PROMPT, type DocSection } from '../types'

const BY_IMAGE = L('按图片计费或按 Token 计费，由管理员在模型价格里设置。', 'Billed per image or by token, as set in the model price.')

export const IMAGE_SECTION: DocSection = {
  id: 'image',
  title: L('图像', 'Images'),
  intro: L('GPT、Grok、Seedream 和 Qwen 用图像接口，Gemini 用自己的原生接口。各系列能调的参数不同，先在下面选好模型系列。', 'GPT, Grok, Seedream and Qwen use the image endpoints. Gemini uses its own format. Settings differ by family, so pick yours below first.'),
  guide: 'image',
  endpoints: [
    {
      id: 'image-generations', studio: 'image', billing: BY_IMAGE,
      title: L('文字生成图像', 'Generate an image'),
      desc: L('根据描述生成图像。Seedream 改图也用这个接口。', 'Create an image from a description. Seedream also uses this endpoint for edits.'),
      group: L('OpenAI、Grok 或组合分组。', 'OpenAI, Grok or composite groups.'),
      spec: imageSample('images', 'gpt-image-2', [], { size: '1536x1024', quality: 'high' }), aliases: ['/images/generations'],
      params: [
        MODEL, PROMPT,
        P('size', 'string', 'GPT、Seedream 和 Qwen 的尺寸，例如 1024x1024。', 'Size for GPT, Seedream and Qwen models, such as 1024x1024.'),
        P('quality', 'string', '仅 GPT：low、medium、high。', 'GPT only: low, medium or high.'),
        P('background', 'string', '仅 GPT：opaque 或 transparent。', 'GPT only: opaque or transparent.'),
        P('output_format', 'string', '仅 GPT：png、jpeg 或 webp，默认 png。', 'GPT only: png, jpeg or webp. Defaults to png.'),
        P('aspect_ratio', 'string', '仅 Grok：画面比例，例如 16:9。', 'Grok only: aspect ratio, such as 16:9.'),
        P('resolution', 'string', '仅 Grok：1k 或 2k。', 'Grok only: 1k or 2k.'),
        P('image', 'array', '仅 Seedream：参考图网址或 data URL 列表。', 'Seedream only: reference images as URLs or data URLs.'),
        P('n', 'integer', '一次生成几张，默认 1。Seedream 不支持。', 'How many images to create. Defaults to 1. Not available for Seedream.'),
        P('response_format', 'string', 'Grok 和 Seedream 可用 b64_json，直接返回图片内容。', 'For Grok and Seedream, use b64_json to get the image itself.')
      ],
      fields: [
        P('data[].b64_json', 'string', 'Base64 编码的图片。', 'The image, encoded as Base64.'),
        P('data[].url', 'string', '图片网址，会过期，请及时保存。', 'An image URL. It expires, so save the file soon.')
      ],
      response: json({ created: 1784092923, data: [{ b64_json: '…' }] }),
      notes: [MEDIA_PERMISSION]
    },
    {
      id: 'image-edits', studio: 'image', billing: BY_IMAGE,
      title: L('参考图与改图', 'Edit with reference images'),
      desc: L('上传一张或多张参考图，按描述修改或融合。', 'Upload one or more reference images and change or combine them.'),
      group: L('OpenAI、Grok 或组合分组。', 'OpenAI, Grok or composite groups.'),
      spec: imageSample('images', 'gpt-image-2', [PHOTO]), aliases: ['/images/edits'],
      params: [
        MODEL, PROMPT,
        P('image', 'file', '参考图。多张时重复使用 image[]。', 'Reference image. Repeat image[] for several.', true),
        P('mask', 'file', '蒙版 PNG，透明区域会被重画。', 'A PNG mask. Transparent areas are repainted.')
      ],
      response: json({ created: 1784092923, data: [{ b64_json: '…' }] }),
      notes: [
        MEDIA_PERMISSION,
        L('参考图是网址时改发 JSON：{"images":[{"image_url":"https://…"}]}。', 'For images hosted online, send JSON: {"images":[{"image_url":"https://…"}]}.'),
        L('Grok 只接受 JSON，图片写成 {"type":"image_url","url":"…"}：一张放在 image，多张放在 images，最多 5 张。', 'Grok accepts JSON only, with each image as {"type":"image_url","url":"…"}. Use image for one or images for several, up to 5.')
      ]
    },
    {
      id: 'image-gemini', studio: 'image', billing: BY_IMAGE,
      title: L('Gemini 出图', 'Gemini images'),
      desc: L('生成和改图用同一个接口，参考图放进 parts。', 'One endpoint for creating and editing. Put reference images in parts.'),
      group: L('Gemini 分组，或包含 Gemini 模型的组合分组。', 'Gemini groups, or composite groups that include Gemini models.'),
      spec: imageSample('gemini-image', 'gemini-3-pro-image', [], { resolution: '2K' }),
      params: [
        P('contents', 'array', '描述和参考图。参考图写成 {"inlineData":{"mimeType":"image/png","data":"…"}}。', 'The description and any reference images, each as {"inlineData":{"mimeType":"image/png","data":"…"}}.', true),
        P('generationConfig.responseModalities', 'array', '写成 ["TEXT","IMAGE"] 才会返回图片。', 'Set to ["TEXT","IMAGE"] to get images back.', true),
        P('generationConfig.imageConfig.aspectRatio', 'string', '画面比例，例如 16:9。', 'Aspect ratio, such as 16:9.'),
        P('generationConfig.imageConfig.imageSize', 'string', '清晰度：1K、2K、4K，因模型而异。', 'Resolution: 1K, 2K or 4K, depending on the model.')
      ],
      fields: [P('candidates[].content.parts[].inlineData.data', 'string', 'Base64 编码的图片，同一回复里也可能有文字。', 'The image as Base64. The same reply may also contain text.')],
      response: json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: '…' } }] } }] }),
      notes: [MEDIA_PERMISSION]
    },
    {
      id: 'image-responses', studio: 'image',
      title: L('在 Responses 里出图', 'Images through Responses'),
      desc: L('把 image_generation 作为工具传入，适合边聊边画，或已经接入 Responses 的程序。', 'Pass image_generation as a tool. Useful for drawing inside a conversation or in apps that already use Responses.'),
      group: L('OpenAI 或组合分组，仅支持 GPT 图像模型。', 'OpenAI or composite groups, with GPT image models only.'),
      spec: imageSample('responses-image', 'gpt-image-2'),
      params: [
        MODEL,
        P('input', 'array', '描述和参考图，参考图写成 {"type":"input_image","image_url":"…"}。', 'The description and references, each as {"type":"input_image","image_url":"…"}.', true),
        P('tools', 'array', '包含 {"type":"image_generation"}，size、quality 等参数写在这里。', 'Include {"type":"image_generation"}. Settings such as size and quality go here.', true),
        P('tool_choice', 'object', '写成 {"type":"image_generation"} 时一定会出图。', 'Set to {"type":"image_generation"} to always produce an image.')
      ],
      fields: [P('output[].result', 'string', 'type 为 image_generation_call 的那一项里，是 Base64 编码的图片。', 'In the image_generation_call item: the image as Base64.')],
      response: json({ id: 'resp_…', status: 'completed', output: [{ type: 'image_generation_call', status: 'completed', result: '…' }] }),
      notes: [MEDIA_PERMISSION]
    },
    {
      id: 'image-async', studio: 'image', billing: BY_IMAGE,
      title: L('异步出图', 'Asynchronous images'),
      desc: L('先拿到任务编号，再查询结果，适合耗时长或经过 CDN 的场景。请求参数与同步接口相同。', 'Returns a task ID to poll. Suits slow requests or sites behind a CDN. Takes the same parameters.'),
      group: L('OpenAI 或 Grok 分组，且管理员已配置对象存储。', 'OpenAI or Grok groups, once an administrator has set up object storage.'),
      spec: imageSample('images-async', 'gpt-image-2'), aliases: ['/images/generations/async'],
      fields: [
        P('task_id', 'string', '任务编号，查询时使用。', 'Task ID, used when polling.'),
        P('poll_url', 'string', '查询地址。', 'Where to poll.'),
        P('expires_at', 'integer', '结果保留到什么时候。', 'When the result is deleted.')
      ],
      response: json({ id: 'imgtask_…', task_id: 'imgtask_…', object: 'image.generation.task', status: 'processing', poll_url: '/v1/images/tasks/imgtask_…' }),
      related: [
        { method: 'GET', path: '/v1/images/tasks/{task_id}', desc: L('查询结果', 'Get the result') },
        { method: 'POST', path: '/v1/images/edits/async', desc: L('异步改图', 'Edit asynchronously') }
      ],
      notes: [
        MEDIA_PERMISSION,
        L('提交成功返回 202，按 Retry-After 的秒数查询。', 'A successful submission returns 202. Poll at the interval given in Retry-After.'),
        L('不支持 stream。', 'stream is not supported.')
      ]
    },
    {
      id: 'image-task',
      title: L('查询异步出图', 'Check an image task'),
      desc: L('用提交时的密钥查询。status 为 completed 时，从 result.data 取图。', 'Use the key that submitted the task. When status is completed, read result.data.'),
      spec: buildPollRequest('images-async', 'TASK_ID'), aliases: ['/images/tasks/{task_id}'],
      fields: [
        P('status', 'string', 'processing、completed 或 failed。', 'processing, completed or failed.'),
        P('result', 'object', '与同步接口返回的内容相同。', 'The same content the synchronous endpoint returns.'),
        P('error', 'object', '失败原因。', 'Why it failed.')
      ],
      response: json({ task_id: 'TASK_ID', status: 'completed', result: { data: [{ url: 'https://…' }] } })
    },
    {
      id: 'image-batches',
      title: L('批量出图', 'Batch images'),
      desc: L('一次提交最多 200 张，在后台处理，完成后逐张或打包下载。', 'Submit up to 200 images at once. They run in the background, then download one by one or as a ZIP.'),
      group: L('Gemini 分组，且管理员开启了批量出图。', 'Gemini groups with batch images enabled by an administrator.'),
      billing: L('按成功的图片计费，失败的不收费。提交时会按预计张数冻结余额。', 'Charged per successful image. Failed images are free. The estimated total is held when you submit.'),
      spec: {
        method: 'POST', path: '/v1/images/batches', auth: 'bearer',
        json: { model: 'gemini-3-pro-image', items: [{ custom_id: 'cover_001', prompt: '白色背景上的一只陶瓷杯', output_count: 2 }, { custom_id: 'cover_002', prompt: '木桌上的一只陶瓷杯' }], image_size: '1K', response_mime_type: 'image/png' }
      },
      params: [
        MODEL,
        P('items[].custom_id', 'string', '自定义编号，用来对应结果。', 'Your own ID, used to match results.', true),
        P('items[].prompt', 'string', '画面描述。', 'What to generate.', true),
        P('items[].output_count', 'integer', '同一条描述生成几张，1 到 4，默认 1。', 'Images per prompt, from 1 to 4. Defaults to 1.'),
        P('items[].reference_images', 'array', '参考图，每项有 mime_type 和 data（Base64，不带 data URL 前缀）。Flash 最多 3 张，Pro 最多 14 张。', 'Reference images, each with mime_type and data (Base64 without a data URL prefix). Up to 3 for Flash models and 14 for Pro.'),
        P('image_size', 'string', '目前只支持 1K。', 'Only 1K for now.'),
        P('aspect_ratio', 'string', '画面比例。', 'Aspect ratio.'),
        P('Idempotency-Key', 'header', '请求头。重复提交同一个值不会创建两个任务。', 'A header. Sending the same value again will not create a second batch.')
      ],
      fields: [
        P('status', 'string', 'queued、running、processing_results、settling，最后是 completed、failed 或 cancelled。', 'queued, running, processing_results or settling, then completed, failed or cancelled.'),
        P('success_count / fail_count', 'integer', '成功和失败的数量。', 'How many succeeded and failed.'),
        P('estimated_cost / actual_cost', 'number', '预计费用和实际费用。', 'Estimated and final cost.')
      ],
      response: json({ id: 'imgbatch_…', object: 'image.batch', status: 'queued', item_count: 2, success_count: 0, fail_count: 0, estimated_cost: 0.25, actual_cost: null }),
      related: [
        { method: 'GET', path: '/v1/images/batches', desc: L('列出任务', 'List batches') },
        { method: 'GET', path: '/v1/images/batches/models', desc: L('查看可用模型', 'List supported models') },
        { method: 'GET', path: '/v1/images/batches/{id}', desc: L('查询进度', 'Check progress') },
        { method: 'GET', path: '/v1/images/batches/{id}/items', desc: L('列出每条描述的结果', 'List the result of each prompt') },
        { method: 'GET', path: '/v1/images/batches/{id}/items/{custom_id}/content', desc: L('下载一张图片', 'Download one image') },
        { method: 'GET', path: '/v1/images/batches/{id}/download', desc: L('打包下载', 'Download everything as a ZIP') },
        { method: 'POST', path: '/v1/images/batches/{id}/cancel', desc: L('取消任务', 'Cancel a batch') },
        { method: 'DELETE', path: '/v1/images/batches/{id}/outputs', desc: L('删除已生成的图片', 'Delete the images') },
        { method: 'DELETE', path: '/v1/images/batches/{id}', desc: L('删除任务记录', 'Delete the record') }
      ],
      notes: [L('图片默认保留 72 小时，请及时下载。', 'Images are kept for 72 hours by default, so download them in time.')]
    }
  ]
}
