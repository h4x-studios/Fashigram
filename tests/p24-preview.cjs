// Serve one disposable post for a signed-out reviewer. No test session is issued to visitors.
const lab=require('./p24-lab.cjs');
const adapter=require('./p24-http.cjs');
lab(async db=>{
    const post=await db.publish();
    await db.admin("update fg_posts set declared_genre='Lolita', substyle=null, caption=$2 where id=$1",[post,db.name+' · Local wardrobe preview']);
    await db.admin("update fg_post_genre_votes set genre='Lolita' where post_id=$1",[post]);
    await adapter(db,async()=>{
        console.log('Local preview http://127.0.0.1:3271/post/'+post);
        await new Promise(resolve=>{
            process.once('SIGINT',resolve);
            process.once('SIGTERM',resolve);
        });
    });
}).catch(e=>{console.error(e.message);process.exitCode=1});
