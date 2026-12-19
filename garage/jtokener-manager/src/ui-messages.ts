// Keep CLI diagnostics stable while presenting Chinese feedback in Alfred.
const messages: Record<string, string> = {
  'Complete Database IP:Port and Database Username in Workflow Configuration.': '请在工作流配置中填写「数据库地址与端口」和「数据库用户名」。',
  'Set Database IP:Port to a host and port without a protocol or database path.': '数据库地址只填写主机与端口，不含协议或数据库路径。',
  'Configure database access in Workflow Configuration, or set DB_URL for standalone CLI use.': '请在工作流配置中设置数据库连接。',
  'Unable to read the file specified by --env-file.': '无法读取指定的环境配置文件。',
  'Enter dates as YYYY-MM-DD.': '请按 YYYY-MM-DD 格式输入日期。',
  'Start date must be on or before end date.': '开始日期不能晚于结束日期。',
  'Provide both --start and --end, or select --preset.': '请输入开始和结束日期，或选择快捷日期。',
  'Unable to read the CSV. Select a readable UTF-8 file.': '无法读取 CSV，请选择可读取的 UTF-8 文件。',
  'The Excel contains no billing records.': 'Excel 中没有账单记录。',
  'Bana Excel must contain the 余额明细 worksheet.': 'Bana Excel 必须包含「余额明细」工作表。',
  'Unable to parse Bana Excel. Select a valid .xlsx balance-log export.': '无法解析 Bana Excel，请选择有效的余额明细 .xlsx 导出文件。',
  'Invalid Bana Excel headers.': 'Bana Excel 表头无效，请检查余额明细工作表。',
  'Bana Excel must contain exported values, without formulas or error cells.': 'Bana Excel 必须包含导出的原始值，不能包含公式或错误单元格。',
  'Excel import is supported only for Bana. Select the matching CSV for other sources.': '仅 Bana 支持 Excel 导入，其他来源请选择对应的 CSV 文件。',
  'Unable to read Bana Excel. Select a readable .xlsx file.': '无法读取 Bana Excel，请选择可读取的 .xlsx 文件。',
  'The CSV contains no billing records.': 'CSV 中没有账单记录。',
  'Select a TYY billing period (YYYYMM) before importing.': '导入前请选择 TYY 账期（YYYYMM）。',
  'The CSV contains no records for the selected billing period.': 'CSV 中没有所选账期的记录。',
  'Billing period selection is only supported for TYY.': '只有 TYY 支持选择账期。',
  'CSV import failed. Check database access, table and sequence permissions, then try again.': 'CSV 导入失败，请检查数据库连接、表和序列权限后重试。',
  'Unable to query billing. Check database settings, access and table availability.': '无法查询账单，请检查数据库配置、连接和账单表。',
  'Conflicting upstream mappings for the same JT channel ID. Check Channel mappings in Workflow Configuration.': '同一 JT 渠道 ID 的上游映射冲突，请检查工作流配置中的「渠道映射」。',
  'Use one upstream per line: myu=9,12, me=3, tyy=15, xh=20 or bana=21.': '每行填写一个上游，例如 myu=9,12、me=3、tyy=15、xh=20 或 bana=21。',
  'Each upstream may appear on only one line.': '同一个上游只能出现在一行。',
  'Channel IDs must be comma-separated digits with an optional # prefix.': '渠道 ID 必须是逗号分隔的数字，可带 # 前缀。',
};

export function uiError(message: string): string {
  if (messages[message]) return messages[message];
  const mapping = /^Channel mappings line (\d+): (.*)$/.exec(message);
  if (mapping) return `渠道映射第 ${mapping[1]} 行：${uiError(mapping[2]!)}`;
  const conflict = /^Channel #(\d+) is already assigned to (\w+) on line (\d+)\.$/.exec(message);
  if (conflict) return `渠道 #${conflict[1]} 已在第 ${conflict[3]} 行归属 ${conflict[2]}。`;
  const date = /^Invalid calendar date: (.*)\.$/.exec(message);
  if (date) return `无效日期：${date[1]}。`;
  const headers = /^(CSV|Excel) headers do not match the selected (\w+) channel\.$/.exec(message);
  if (headers) return `${headers[1]} 表头与所选 ${headers[2]} 来源不匹配。`;
  const structure = /^Invalid CSV structure(?: near line (\d+))?\./.exec(message);
  if (structure) return `CSV 结构无效${structure[1] ? `（第 ${structure[1]} 行附近）` : ''}，请检查列数和引号。`;
  const excelRow = /^Excel record (\d+): (unexpected column count|amount exceeds six decimal places)\.$/.exec(message);
  if (excelRow) return `Excel 第 ${excelRow[1]} 笔记录${excelRow[2] === 'unexpected column count' ? '列数与表头不一致' : '的金额超过六位小数'}。`;
  const record = /^(CSV|Excel) record (\d+): (.*?) (.*)$/.exec(message);
  if (record) return `${record[1]} 第 ${record[2]} 笔记录的「${record[3]}」字段无效，请检查格式、取值和金额精度。`;
  if (message.startsWith('error:')) return '操作参数无效，请检查日期、来源和账期后重试。';
  return message;
}
