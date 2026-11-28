"""Generate current declarations separately from historical engineering notes."""
import json


def write_facts(root, facts, sync_entry, outputs=None):
    menus='、'.join(m['label'] for m in facts['menus'] if m['implemented'])
    text=f'''# 当前工程事实（构建生成）

显示版本 **{facts['displayVersion']}**；发布入口 **{facts['entryFile']}**；存档 schema **{facts['schemaVersion']}**；重放规则 **{facts['replayVersion']}**。这些标识含义不同。

设备 profile：`{facts['profileId']}`。{facts['cases']} 个内置病例、{facts['topics']} 个教材主题、{facts['demonstrations']} 组示范、{facts['parameters']} 项设备参数。

已实现菜单：{menus}。

HTML SHA-256：`{facts['releaseSha256']}`。

版本唯一来源为 `project.json`；数量和菜单从实际构建的公开声明读取，见 `facts.cjs`。本摘要只说明构建内容，不代表测试通过；当前验证见 TEST-RESULTS.md 及对应执行记录。

规则 20 → 21（1.0）：抛光轮惯性转动期间禁止确认水箱清理。规则 20 的 PLB-2R 存档须明确确认后按新规则重算副本；原文件不变。规则 19／20 的 Type PC 存档保持 PC 身份直接恢复。恢复动作预留配额覆盖描形校准取消、修整停止与惯性停稳，避免生成无法恢复的满额存档。

历史规则 19 → 20：新增 PLB-2R profile、POL 工序、14 项抛光维护声明（13 可调、一项待核只读）、抛光修整与冻结复测。

规则 18 → 19：增加测量后的毛坯缺损警示、90 mm 加工边界及描形标准件校准事务。规则 18 的重启保护保留。schema 不变；历史规则 5–18 的记录须明确同意后迁移重放副本，不覆盖原始存档。运行中加工、描形、修整与标准件校准恢复为暂停或取消状态。

范围仍为离线教学模型；手册规定、虚构样本和工程近似不混同。动作示意、误差注入和补偿试片不证明真实设备精度或成品合格。
'''
    for destination in [root]+([root.parent] if sync_entry else []):
        for path, value in [(destination/'CURRENT-FACTS.md', text), (destination/'current-facts.json', json.dumps(facts,ensure_ascii=False,indent=2))]:
            if outputs is None: path.write_text(value,encoding='utf-8')
            else: outputs[path]=value.encode('utf-8')
