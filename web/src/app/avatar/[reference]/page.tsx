import {Viewer} from '@/components/avatar/Viewer';

export default async function AvatarPage({params}:{params:Promise<{reference:string}>}) {
    const {reference} = await params;
    return <div className="avatar-panel"><div className="viewer"><Viewer reference={reference}/></div></div>;
}
