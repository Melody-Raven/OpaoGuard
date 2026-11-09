/**
 * 运营团队成员信息
 * 新增/修改成员只需编辑下面的数组，每个成员包含：
 * name      名字
 * intro     一句话介绍
 * languages 常用编程语言
 * location  居住地
 * email     邮箱
 * github    GitHub 主页链接
 */
export interface TeamMember {
  name: string;
  intro: string;
  languages: string[];
  location: string;
  email: string;
  github: string;
}

export const teamMembers: TeamMember[] = [
  {
    name: "Opao",
    intro: "团队负责人，负责博客整体运营与内容审核。",
    languages: ["TypeScript", "Python"],
    location: "中国 · 上海",
    email: "opao@opao.today",
    github: "https://github.com/Melody-Raven",
  },
  {
    name: "成员二（示例）",
    intro: "负责前端开发与技术分享，示例数据请替换。",
    languages: ["Go", "Rust"],
    location: "中国 · 深圳",
    email: "member2@opao.today",
    github: "https://github.com/Melody-Raven",
  },
];
