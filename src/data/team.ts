/**
 * 运营团队成员信息
 * 新增/修改成员只需编辑下面的数组，每个成员包含：
 * name      名字
 * intro     一句话介绍
 * languages 常用编程语言
 * email     邮箱
 * github    GitHub 主页链接
 */
export interface TeamMember {
  name: string;
  intro: string;
  languages: string[];
  email: string;
  github: string;
}

export const teamMembers: TeamMember[] = [
  {
    name: "Raven / 骁亦",
    intro:
      "Opao成员。骁亦是一个热爱编程的人，主要居住地重庆，他的主要兴趣爱好是 CSharp 混淆 / 反混淆 / 逆向（CrackMe），他非常喜欢福瑞文化，他是个 Gay，他喜欢嘴臭并且破解一些狗屎。欢迎Furry来扩列（并没有对象），发送你的QQ号到上方邮箱，仅限Furry，挂圈的骡子勿扰😂",
    languages: ["CSharp", "Vue"],
    email: "Anym0r2@iCloud.com",
    github: "https://github.com/Melody-Raven",
  },
];
