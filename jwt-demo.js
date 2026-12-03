import jwt from 'jsonwebtoken';
import {configDotenv} from "dotenv";

configDotenv();

const user = {
    id: 1,
    username: 'testuser',
    email: 'testuser@example.com'
};

async function generateToken() {
    const token=jwt.sign(
    {
        id:user.id,
        email:user.email
    },
    process.env.JWT_SECRET,
    {
        expiresIn:'1h'
    }
    );
    console.log('Generated JWT Token:', token);

    //verify
    const decoded=jwt.verify(token,process.env.JWT_SECRET)
    console.log('Decoded Token:', decoded);

    console.log('User Id:', decoded.id);
    console.log('User Email:', decoded.email);

    try{
        const inavlidtoken=token+"123"
        jwt.verify(inavlidtoken,process.env.JWT_SECRET)
    } catch (error) {
        console.log('Invalid token');
    }


}
generateToken();


