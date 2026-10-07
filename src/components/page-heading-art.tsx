import Image from "next/image";

const SCENES = {
  projects: ["router", "sunglass"], tasks: ["exam/blue_pencil_withmouth", "kreng"],
  calendar: ["ann", "tawaan"], meetings: ["jub", "okusan"],
  board: ["router", "exam/blue_pencil_nomouth"], admin: ["aj", "ahae"],
  activity: ["bboy", "dab"], search: ["nukkseup", "eh"],
  profile: ["sunglass", "aun"], requests: ["cry", "exam/yellow_pencil_withmouth"],
  form: ["portfolio", "exam/yellow_pencil_nomouth"],
} as const;

export function PageHeadingArt({ scene }: { scene: keyof typeof SCENES }) {
  const [front, back] = SCENES[scene];
  return <span className="worky-heading-art" aria-hidden="true">
    <span className="worky-heading-art-halo" />
    <Image src={`/brand/pengu-v2/${back}.png`} alt="" width={72} height={72} className="worky-heading-art-back" />
    <Image src={`/brand/pengu-v2/${front}.png`} alt="" width={88} height={88} className="worky-heading-art-front" />
  </span>;
}
