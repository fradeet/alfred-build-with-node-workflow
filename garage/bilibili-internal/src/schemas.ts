import { z } from 'zod';

export const followingRoomSchema = z.object({
  roomid: z.int().positive().meta({ description: '直播间 ID，可拼接 https://live.bilibili.com/{roomid}。' }),
  uid: z.int().positive().meta({ description: '主播用户 ID；使用安全整数校验，避免大整数精度丢失。' }),
  uname: z.string().meta({ description: '主播昵称。' }),
  title: z.string().meta({ description: '直播间标题。' }),
  live_status: z.int().meta({ description: '直播状态；当前业务仅将 1 视为正在直播，其他值保留但不展示。' }),
  face: z.string().meta({ description: '主播头像地址。' }),
  record_num: z.int().nonnegative().meta({ description: 'record 系列计数字段；样本为 0，具体业务含义待确认。' }),
  recent_record_id: z.string().meta({ description: 'recent_record 系列标识；样本为空字符串，具体业务含义待确认。' }),
  is_attention: z.int().meta({ description: '关注标记；已提供的关注条目样本为 1，其他取值含义待确认。' }),
  clipnum: z.int().nonnegative().meta({ description: 'clip 计数字段；具体统计口径待确认。' }),
  fans_num: z.int().nonnegative().meta({ description: '接口返回的粉丝计数；样本均为 0，不据此认定为实际粉丝数。' }),
  area_name: z.string().meta({ description: '分区名称字段；样本为空，当前展示使用 area_name_v2。' }),
  area_value: z.string().meta({ description: '分区关联值；样本为空字符串，具体含义待确认。' }),
  tags: z.string().meta({ description: '标签原始文本；不假设分隔符或转换为数组。' }),
  recent_record_id_v2: z.string().meta({ description: 'v2 版本的 recent_record 标识；具体业务含义待确认。' }),
  record_num_v2: z.int().nonnegative().meta({ description: 'v2 版本的 record 计数；具体统计口径待确认。' }),
  record_live_time: z.int().nonnegative().meta({ description: 'record 相关时间字段；样本为 0，单位及是否为时间戳待确认。' }),
  area_name_v2: z.string().meta({ description: '当前展示使用的直播分区名称，例如“主机游戏”。' }),
  room_news: z.string().meta({ description: '直播间公告原始文本。' }),
  switch: z.boolean().meta({ description: '接口返回的布尔开关；含义待确认，不作为开播判断依据。' }),
  watch_icon: z.string().meta({ description: '与观看指标一起返回的图标地址。' }),
  text_small: z.string().meta({ description: '观看指标展示文本，例如“5.5万”；保留原文，不解释为在线人数。' }),
  room_cover: z.string().meta({ description: '直播间封面地址。' }),
  parent_area_id: z.int().nonnegative().meta({ description: '父级直播分区 ID。' }),
  area_id: z.int().nonnegative().meta({ description: '直播子分区 ID。' }),
}).meta({
  title: 'FollowingRoom',
  description: '直播关注接口的房间条目，包含开播和未开播房间。 按已提供的响应及真实分页数据建模；未声明的额外字段允许存在，解析时剔除。 图片地址保留为字符串，不强制 URL 格式，以兼容接口返回空字符串。',
});

/** 保留现有导出名称；此别名本身不约束 live_status === 1。 */
export const liveRoomSchema = followingRoomSchema;
/** 接口房间条目的推导类型。 */
export type FollowingRoom = z.infer<typeof followingRoomSchema>;
/** 业务沿用的类型名称；开播状态由服务层筛选保证。 */
export type LiveRoom = FollowingRoom;

export const responseEnvelopeSchema = z.object({
  code: z.int().meta({ description: '业务状态码：0 表示成功，非零表示失败，与 HTTP 状态码分开判断。' }),
  data: z.unknown().optional().meta({ description: '此阶段尚未解析的业务数据；错误响应允许缺失。' }),
}).meta({
  title: 'ResponseEnvelope',
  description: '最小业务信封；先读取错误码，避免错误响应缺少 data 时误报结构错误。',
});

export const followingPageSchema = z.object({
  title: z.string().meta({ description: '页面标题，例如“哔哩哔哩直播 - 我的关注”。' }),
  pageSize: z.int().positive().meta({ description: '服务端返回的每页条目数。' }),
  totalPage: z.int().nonnegative().meta({ description: '服务端报告的总页数；客户端只请求指定页，不自动遍历。' }),
  list: z.array(followingRoomSchema).meta({ description: '当前页房间列表，不假定按直播状态排序。' }),
  count: z.int().nonnegative().meta({ description: '接口报告的列表总条目数；与 never_lived_count 的包含关系尚未确认。' }),
  never_lived_count: z.int().nonnegative().meta({ description: '接口报告的从未开播数量。' }),
  live_count: z.int().nonnegative().meta({ description: '接口报告的正在直播总数，不等于当前页列表长度。' }),
  never_lived_faces: z.array(z.unknown()).meta({ description: '从未开播对象的头像相关集合；仅有空数组样本，元素结构待非空样本确认。' }),
}).meta({
  title: 'FollowingPage',
  description: '成功响应的 data：当前页房间列表、分页信息和接口报告的统计值。',
});

export const followingSuccessResponseSchema = z.object({
  code: z.literal(0).meta({ description: '成功业务码。' }),
  message: z.string().meta({ description: '服务端结果说明，成功样本为“OK”。' }),
  ttl: z.int().meta({ description: '接口返回的 TTL 原始值；单位和语义未确认，不用作本地缓存时长。' }),
  data: followingPageSchema.meta({ description: '完整分页数据。' }),
}).meta({
  title: 'FollowingSuccessResponse',
  description: '关注接口完整成功响应；HTTP 成功后仍需确认业务 code 为 0。',
});

export const followingErrorResponseSchema = z.object({
  code: z.int().refine(code => code !== 0).meta({ description: '非零业务错误码；实测 -101 表示当前请求未通过登录认证。' }),
  message: z.string().optional().meta({ description: '可选的服务端错误说明。' }),
  ttl: z.int().optional().meta({ description: '可选的 TTL 原始值，不参与缓存策略。' }),
  data: z.unknown().optional().meta({ description: '错误附加数据，允许缺失或为 null；暂无固定结构。' }),
}).meta({
  title: 'FollowingErrorResponse',
  description: '非零业务码的错误响应；不假定其具有成功响应的 data 结构。',
});

export const responseSchema = z.union([followingSuccessResponseSchema, followingErrorResponseSchema]).meta({
  title: 'FollowingResponse',
  description: '完整响应联合模型，同时接受成功分页和业务失败响应。',
});
/** 成功响应 data 的推导类型。 */
export type FollowingPage = z.infer<typeof followingPageSchema>;
/** 完整成功响应的推导类型。 */
export type FollowingSuccessResponse = z.infer<typeof followingSuccessResponseSchema>;
/** 完整错误响应的推导类型。 */
export type FollowingErrorResponse = z.infer<typeof followingErrorResponseSchema>;
/** 成功或错误响应的联合类型。 */
export type FollowingResponse = z.infer<typeof responseSchema>;

export const followingPaginationSchema = z.object({
  page: z.int().positive().meta({ description: '请求页码，从 1 开始。' }),
  pageSize: z.int().positive().meta({ description: '请求的每页条目数，对应接口的 page_size。' }),
}).meta({ title: 'FollowingPagination', description: '单页关注列表的请求参数。' });
export type FollowingPagination = z.infer<typeof followingPaginationSchema>;
