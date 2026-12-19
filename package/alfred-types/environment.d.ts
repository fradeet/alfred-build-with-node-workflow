/** Alfred 预置环境变量：https://www.alfredapp.com/help/workflows/prepopulated-environment-variables/ */
export interface AlfredEnvironment {
  // 工作流变量
  /** 工作流的 Bundle ID。 */
  alfred_workflow_bundleid?: string | undefined;
  /** 工作流名称。 */
  alfred_workflow_name?: string | undefined;
  /** 工作流描述。 */
  alfred_workflow_description?: string | undefined;
  /** 工作流版本。 */
  alfred_workflow_version?: string | undefined;
  /** 工作流的唯一标识符。 */
  alfred_workflow_uid?: string | undefined;
  /** 持久数据目录；仅配置 Bundle ID 后提供，目录需要自行创建。 */
  alfred_workflow_data?: string | undefined;
  /** 可丢弃的缓存目录；仅配置 Bundle ID 后提供，目录需要自行创建。 */
  alfred_workflow_cache?: string | undefined;

  // Alfred 变量
  /** Alfred 版本，不含构建号。 */
  alfred_version?: string | undefined;
  /** Alfred 构建号，以字符串提供。 */
  alfred_version_build?: string | undefined;
  /** Alfred 偏好设置包的路径，已考虑同步位置。 */
  alfred_preferences?: string | undefined;
  /** 标识当前 Mac 的哈希，对应偏好设置包内的 preferences/local/ 目录。 */
  alfred_preferences_localhash?: string | undefined;

  // 主题变量
  /** 当前主题的标识符。 */
  alfred_theme?: string | undefined;
  /** 当前主题的窗口宽度，以字符串提供。 */
  alfred_theme_window_width?: string | undefined;
  /** 当前主题的背景色，例如 rgba(0,0,0,0.40)。 */
  alfred_theme_background?: string | undefined;
  /** 选中结果的背景色。 */
  alfred_theme_selection_background?: string | undefined;
  /** 副标题显示模式：0 始终；1 仅替代操作；2 仅选中结果；3 从不。 */
  alfred_theme_subtext?: '0' | '1' | '2' | '3' | undefined;

  // 高级变量
  /** 调试面板打开时为 '1'，否则不设置。 */
  alfred_debug?: '1' | undefined;
  /** 触发当前操作的关键词，仅 Script Filter 提供。 */
  alfred_workflow_keyword?: string | undefined;
}
