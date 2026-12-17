import { afterEach, describe, expect, it } from 'vitest';
import { InteractiveRunner } from '../../server/interactiveRunner';

const runners: InteractiveRunner[] = [];
function runner(): InteractiveRunner {
  const instance = new InteractiveRunner({ compileTimeoutMs: 20_000, runTimeoutMs: 2_000, maxTimeoutMs: 5_000, sessionTtlMs: 10_000 });
  runners.push(instance);
  return instance;
}

async function waitForExit(instance: InteractiveRunner, id: string, after = 0) {
  const deadline = Date.now() + 6_000;
  let cursor = after;
  let events: import('../../server/interactiveRunner').InteractiveEvent[] = [];
  let session: import('../../server/interactiveRunner').InteractiveSessionSnapshot | undefined;
  while (Date.now() < deadline) {
    const result = await instance.events(id, cursor, 250);
    if (!result) throw new Error('Session disappeared before exit');
    events.push(...result.events);
    cursor = result.nextCursor;
    session = result.session;
    if (session.status === 'exited' || session.status === 'error' || session.status === 'killed') {
      return { events, session, nextCursor: cursor };
    }
  }
  throw new Error('Timed out waiting for process exit');
}

afterEach(async () => {
  await Promise.all(runners.splice(0).map((instance) => instance.dispose()));
});

describe('المنفذ التفاعلي وصندوق الاختبارات', () => {
  it('يجعل rand وtime حتميين داخل الاختبار فقط', async () => {
    const instance = runner();
    const result = await instance.executeSandbox({
      code: '#include <iostream>\n#include <cstdlib>\n#include <ctime>\nint main(){srand(time(0));std::cout<<rand()%6+1<<"\\n"<<rand()%6+1<<"\\n"<<rand()%6+1<<"\\n"<<time(0)<<"\\n";}',
      randomValues: [13, 5, 0],
      timeValue: 12345,
      runs: [{}],
    });
    expect(result.success).toBe(true);
    expect(result.results[0].stdout).toBe('2\n6\n1\n12345\n');
  });

  it('يحفظ الملفات بين runs ويعيد محتواها', async () => {
    const instance = runner();
    const result = await instance.executeSandbox({
      code: `#include <iostream>\n#include <fstream>\n#include <string>\nusing namespace std;\nint main(){string name;cin>>name;ofstream out("scores.txt",ios::app);out<<name<<endl;out.close();ifstream in("scores.txt");string line;while(in>>line)cout<<line<<endl;in.close();}`,
      runs: [{ input: 'Sara\n' }, { input: 'Omar\n', expectedFiles: { 'scores.txt': 'Sara\nOmar\n' } }],
    });
    expect(result.success).toBe(true);
    expect(result.files['scores.txt']).toBe('Sara\nOmar\n');
    expect(result.results[0].stdout).toBe('Sara\n');
    expect(result.results[1].stdout).toBe('Sara\nOmar\n');
  });

  it('يلتقط SIGFPE الحقيقية ويحفظ الناتج قبل الانهيار', async () => {
    const instance = runner();
    const result = await instance.executeSandbox({
      code: '#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<"قبل القسمة\\n"<<std::flush;std::cout<<a/b<<std::endl;std::cout<<"بعد القسمة\\n";}',
      runs: [{ input: '8 0\n' }],
    });
    expect(result.success).toBe(false);
    expect(result.results[0].signal).toBe('SIGFPE');
    expect(result.results[0].stdout).toContain('قبل القسمة');
    expect(result.results[0].stdout).not.toContain('بعد القسمة');
  });

  it('يمرر stdin الأولي إلى العملية دون انتظار إدخال جديد', async () => {
    const instance = runner();
    const session = await instance.start({
      code: '#include <iostream>\n#include <string>\nint main(){std::string name;int age;std::cin>>name;std::cin>>age;std::cout<<name<<" "<<age<<std::endl;}',
      stdin: 'سارة\n14\n',
      timeoutMs: 3_000,
    });
    const { events, session: completed } = await waitForExit(instance, session.id);
    expect(completed.status).toBe('exited');
    expect(completed.exitCode).toBe(0);
    expect(events.filter((event) => event.type === 'output').map((event) => event.data).join('')).toContain('سارة 14');
  });

  it('يسمح بإدخال قيمة بعد ظهور الطلب ثم يكمل', async () => {
    const instance = runner();
    const session = await instance.start({ code: '#include <iostream>\nint main(){int n;std::cout<<"Choose: ";std::cin>>n;std::cout<<n*2<<std::endl;}', timeoutMs: 3_000 });
    const pending = await instance.events(session.id, 0, 2_000);
    expect(pending?.events.some((event) => event.type === 'awaiting_input')).toBe(true);
    expect(pending?.events.filter((event) => event.type === 'output').map((event) => event.data).join('')).toContain('Choose:');
    await instance.input(session.id, '7');
    const finished = await waitForExit(instance, session.id, pending?.nextCursor);
    expect(finished.events.some((event) => event.type === 'exit' && event.exitCode === 0)).toBe(true);
    const stdout = finished.events.filter((event) => event.type === 'output').map((event) => event.data).join('');
    expect(stdout).toContain('14');
  });

  it('لا يعرض طلب إدخال لبرنامج بلا cin', async () => {
    const instance = runner();
    const session = await instance.start({ code: '#include <iostream>\nint main(){std::cout<<"done\\n";}', timeoutMs: 3_000 });
    const finished = await waitForExit(instance, session.id);
    expect(finished.events.some((event) => event.type === 'exit' && event.exitCode === 0)).toBe(true);
    expect(finished.events.some((event) => event.type === 'awaiting_input')).toBe(false);
  });

  it('يوقف إنشاء ملفات غير نصية أثناء التنفيذ', async () => {
    const instance = runner();
    const result = await instance.executeSandbox({
      code: '#include <fstream>\n#include <string>\nint main(){for(int i=0;i<4;i++){std::ofstream out("bad"+std::to_string(i)+".bin");out<<"x";out.close();}}',
      runs: [{}],
    });
    expect(result.success).toBe(false);
    expect(result.results[0].error).toBe('file_limit_exceeded');
  });

  it('يوقف تجاوز عدد الملفات المسموح به', async () => {
    const instance = runner();
    const result = await instance.executeSandbox({
      code: '#include <fstream>\n#include <string>\nint main(){for(int i=0;i<6;i++){std::ofstream out("score"+std::to_string(i)+".txt");out<<i;out.close();}}',
      runs: [{}],
    });
    expect(result.success).toBe(false);
    expect(result.results[0].error).toBe('file_limit_exceeded');
  });

  it('يرفض initialFiles غير النصية', async () => {
    const instance = runner();
    await expect(instance.executeSandbox({
      code: 'int main(){return 0;}',
      initialFiles: { 'bad.bin': 'bad' },
    })).rejects.toThrow(/Only \.txt files are allowed/);
  });

  it('يفرض مهلة الاختبار القصوى لا قيمة run الأكبر', async () => {
    const instance = runner();
    const startedAt = Date.now();
    const result = await instance.executeSandbox({
      code: 'int main(){while(true){}}',
      timeoutMs: 1000,
      runs: [{ timeoutMs: 5000 }],
    });
    expect(result.results[0].timedOut).toBe(true);
    expect(Date.now() - startedAt).toBeLessThan(4000);
  });

  it('يخفي الجلسة بعد delete ويحفظ ملفات مساحة العمل المشتركة', async () => {
    const instance = runner();
    const first = await instance.start({
      code: '#include <fstream>\nint main(){std::ofstream out("scores.txt", std::ios::app);out<<"Sara\\n";out.close();}',
      workspaceKey: 'workspace:test',
    });
    await waitForExit(instance, first.id);
    await instance.delete(first.id);
    expect(instance.get(first.id)).toBeNull();
    expect(await instance.events(first.id, 0, 0)).toBeNull();

    const second = await instance.start({
      code: '#include <fstream>\n#include <string>\n#include <iostream>\nint main(){std::ifstream in("scores.txt");std::string name;while(in>>name)std::cout<<name<<"\\n";in.close();}',
      workspaceKey: 'workspace:test',
    });
    const finished = await waitForExit(instance, second.id);
    const output = finished.events.filter((event) => event.type === 'output').map((event) => event.data).join('');
    expect(output).toContain('Sara');
  });

  it('يعيد إنشاء مساحة العمل بعد انتهاء TTL بدلاً من استخدام مجلد محذوف', async () => {
    const instance = new InteractiveRunner({ compileTimeoutMs: 20_000, runTimeoutMs: 2_000, maxTimeoutMs: 5_000, sessionTtlMs: 30 });
    runners.push(instance);
    const first = await instance.start({
      code: '#include <iostream>\nint main(){std::cout<<"done\\n";}',
      workspaceKey: 'workspace:expiry',
    });
    await waitForExit(instance, first.id);
    await new Promise((resolve) => setTimeout(resolve, 100));

    const second = await instance.start({
      code: '#include <fstream>\n#include <string>\n#include <iostream>\nint main(){std::ifstream in("name.txt");std::string name;in>>name;std::cout<<name<<"\\n";}',
      workspaceKey: 'workspace:expiry',
      initialFiles: { 'name.txt': 'Sara\n' },
    });
    const finished = await waitForExit(instance, second.id);
    expect(finished.session.status).toBe('exited');
    expect(finished.events.filter((event) => event.type === 'output').map((event) => event.data).join('')).toContain('Sara');
  });

  it('يرفض مسارات الملفات الخارجية', async () => {
    const instance = runner();
    await expect(instance.executeSandbox({
      code: 'int main(){return 0;}',
      initialFiles: { '../escape.txt': 'bad' },
    })).rejects.toThrow(/Unsafe file path/);
  });
});
