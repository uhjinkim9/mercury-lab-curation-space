import { Body, Controller, Delete, HttpCode, Inject, Post, Req, UnauthorizedException, UploadedFile, UseInterceptors } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { DataSource } from 'typeorm';
import { AuthService } from '../auth/auth.service';

const types:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'};
@Controller('admin/media')
export class MediaController {
  constructor(@InjectDataSource() private readonly db:DataSource,@Inject(AuthService) private readonly auth:AuthService){}
  private config(){const accountId=process.env.R2_ACCOUNT_ID,bucket=process.env.R2_BUCKET,accessKeyId=process.env.R2_ACCESS_KEY_ID,secretAccessKey=process.env.R2_SECRET_ACCESS_KEY,publicUrl=process.env.R2_PUBLIC_URL?.replace(/\/$/,'');if(!accountId||!bucket||!accessKeyId||!secretAccessKey||!publicUrl)throw new Error('R2 environment is incomplete');return{bucket,publicUrl,client:new S3Client({region:'auto',endpoint:`https://${accountId}.r2.cloudflarestorage.com`,credentials:{accessKeyId,secretAccessKey}})}}
  @Post() @UseInterceptors(FileInterceptor('file',{limits:{fileSize:10*1024*1024}})) async upload(@Req() req:Request,@UploadedFile() file:Express.Multer.File){if(!(await this.auth.getAdmin(req)))throw new UnauthorizedException();const ext=types[file?.mimetype];if(!file||!ext)throw new Error('Unsupported image');const c=this.config(),now=new Date(),key=`blog/${now.getUTCFullYear()}/${String(now.getUTCMonth()+1).padStart(2,'0')}/${crypto.randomUUID()}.${ext}`;await c.client.send(new PutObjectCommand({Bucket:c.bucket,Key:key,Body:file.buffer,ContentType:file.mimetype,CacheControl:'public, max-age=31536000, immutable'}));await this.db.query('INSERT INTO media_assets (object_key,bucket,filename,content_type,size_bytes,alt_text) VALUES ($1,$2,$3,$4,$5,$6)',[key,c.bucket,file.originalname,file.mimetype,file.size,'']);return{url:`${c.publicUrl}/${key}`,key}}
  @Delete() @HttpCode(200) async remove(@Req() req:Request,@Body() body:{key?:string}){if(!(await this.auth.getAdmin(req)))throw new UnauthorizedException();const key=body.key;if(!key||!/^blog\/\d{4}\/\d{2}\/[0-9a-f-]+\.(jpg|png|webp|gif)$/.test(key))throw new Error('Invalid key');const c=this.config();const [asset]=await this.db.query('SELECT id FROM media_assets WHERE object_key=$1 LIMIT 1',[key]);if(!asset)return{deleted:false};const [{used}]=await this.db.query('SELECT EXISTS(SELECT 1 FROM blog_posts WHERE content LIKE $1) AS used',[`%${c.publicUrl}/${key}%`]);if(used)return{deleted:false,used:true};await c.client.send(new DeleteObjectCommand({Bucket:c.bucket,Key:key}));await this.db.query('DELETE FROM media_assets WHERE object_key=$1',[key]);return{deleted:true}}
}

