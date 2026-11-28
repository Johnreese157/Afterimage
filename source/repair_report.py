"""Summarize implemented repair scope separately from actual test evidence."""
import json
from pathlib import Path
from verification import ROOT, sha


def main():
    manifest=json.loads((ROOT/'release-manifest.json').read_text(encoding='utf-8'))
    required={
        'FIX-01':['static-checks'],
        'FIX-02':['power-cycle','power-cycle-browser'],
        'FIX-03':['lifecycle','async-state','async-browser','tracing','demos','demos-advanced'],
        'FIX-04':['power-cycle','regression'],
        'FIX-05':['security','security-browser','static-checks'],
        'FIX-06':['render-projections','render-efficiency','handling-process-browser','tracing-browser'],
        'FIX-07':['ui-integration','regression','static-checks'],
        'FIX-08':['repair-style','themes-browser','panel-alignment','workorder-layout'],
        'FIX-09':['static-checks'],
        'FIX-10':list(manifest['tests']),
        'RC-01':['rc-closure','rc-closure-browser','lcd-processes'],
        'RC-02':['rc-closure','geometry-evidence'],
        'RC-04':['workorder-layout'],
        'RC-05':['guidance','guidance-browser'],
        'RC-06':['rc-closure','rc-closure-browser','tracing','maintenance'],
    }
    titles=['身份和原样基线','重启原子性','关联生命周期','历史规则显式迁移（含真实 17/18 样本）','输入及 CSP 安全加固','限定控件差量渲染','格式化、契约及有限解耦','语义颜色和减少动态效果','自动事实及可验证索引','最终构建、全套验证和交接（含 RC-03）','测量阶段毛坯不足警示','90 mm 普通加工边界','键盘滚动前置条件和有界等待（旧偶发根因仍待观察）','有限故障教学范围说明','标准件校准、复验与独立补偿']
    handoff=ROOT/'deliverables/HANDOFF-VALIDATION.json'
    handoff_ok=False
    if handoff.exists():
        data=json.loads(handoff.read_text(encoding='utf-8'))
        handoff_ok=data.get('releaseSha256')==manifest['release']['sha256'] and data.get('passed') is True
    issues=[]
    for (key,suites),title in zip(required.items(),titles):
        verified=all(manifest['tests'][s]['status']=='passed' for s in suites)
        if key=='FIX-10': verified=verified and handoff_ok
        issues.append({'id':key,'title':title,'classification':'HARDENING' if key in ['FIX-05','FIX-07'] else 'CONFIRMED',
                       'implementationStatus':'IMPLEMENTED','actuallyVerified':verified,'verificationStatus':'PASSED' if verified else 'NOT_RUN_OR_INCOMPLETE','evidence':suites})
    report={'targetSha256':manifest['release']['sha256'],'displayVersion':manifest['displayVersion'],'replayVersion':manifest['replayVersion'],
            'automatedVerificationComplete':all(i['actuallyVerified'] for i in issues),
            'verificationComplete':False,'verificationScope':'automatic regression and clean unpack; manual/multi-browser acceptance remains unverified',
            'issues':issues,'notVerified':manifest['notVerified'],
            'missingOptionalMaterials':['independent audit report','Engineering Atlas','original audit evidence ZIP']}
    rows='\n'.join('| '+i['id']+' '+i['title']+' | 已修复／已实施 | '+('已实际验证' if i['actuallyVerified'] else '尚未完整验证')+' | '+', '.join(i['evidence'])+' |' for i in issues)
    text=f'''# 本轮修复台账

显示 {manifest['displayVersion']}；历史入口 {manifest['release']['file']}；schema {manifest['schemaVersion']}；重放规则 {manifest['replayVersion']}。
当前 HTML：{manifest['release']['bytes']} 字节；SHA-256 `{manifest['release']['sha256']}`。

基线：eecda7b，955099 字节，SHA-256 `456fc9963ce29ab1ebd21c917fdf267c8e91947adb63d6d97afff0c77e82e176`。本地分支 repair/audit-2026-10-20；任务书未修改。旧上传审计身份不匹配原因未知，未覆盖更新功能。

| 问题 | 是否修复 | 是否实际验证 | 证据套件 |
|---|---|---|---|
{rows}

自动验收及解包：{'已完成' if report['automatedVerificationComplete'] else '仍有待执行项'}。跨环境完整人工验收：未完成。人工双击、工具栏缩放、Chrome/Firefox/Safari、真实设备均未宣称通过；缺少旧独立审计附件，未继承其测试结果。

修复根因、安全与性能边界见 REPAIR-REVIEW.md；原始结果/命令/退出码见 test-results 中 JSON、execution.json 和日志。当前套件结果见 TEST-RESULTS.md；干净目录构建及启动见 deliverables/HANDOFF-VALIDATION.json。所有权见 CONTRACTS.md，接手见 HANDOFF.md。

后续手册核对修复和未实现范围见 RC-CLOSURE.md。已增加规则 19 的测量边界与标准件校准教学模型，不等于实机固件或完整手册功能。format-equivalence.json 是独立格式化阶段的 AST 证明，不能用于宣称后续功能字节不变。
'''
    for root in [ROOT,ROOT.parent]:
        (root/'repair-issues.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        (root/'REPAIR-STATUS.md').write_text(text,encoding='utf-8')


if __name__=='__main__': main()
