# Run diagram artwork

The [mod icon](./excalidraw-run-diagram/assets/icon.svg), request sketch and photo upload layout are original work by the Agent-Native contributors under the [repository MIT licence](../../LICENSE). The editor shown is [Excalidraw](https://github.com/excalidraw/excalidraw/tree/a2ec2889babf7d2295469c6d90ebe77fae57df84), © 2020 Excalidraw, [MIT](https://github.com/excalidraw/excalidraw/blob/a2ec2889babf7d2295469c6d90ebe77fae57df84/LICENSE).

The upload example uses a presigned PUT to a private bucket. An object creation event fans out through SNS to two Lambda functions. One writes a thumbnail to the gallery or a review bucket. The other indexes metadata. The output buckets have no upload trigger. Design references from Amazon Web Services include [presigned uploads](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html), [S3 event destinations](https://docs.aws.amazon.com/AmazonS3/latest/userguide/notification-how-to-event-types-and-destinations.html) and [Lambda subscribers](https://docs.aws.amazon.com/sns/latest/dg/sns-lambda-as-subscriber.html).

The pictures and the clip show two fonts that come with Excalidraw. The diagram text is [Nunito](https://github.com/googlefonts/nunito), © 2014 The Nunito Project Authors. The editor controls use [Assistant](https://github.com/hafontia/Assistant), © 2020 The Assistant Project Authors and © 2010 The Source Sans Pro Authors, with Reserved Font Name 'Source'. Both use the [SIL Open Font License 1.1](https://scripts.sil.org/OFL). No font files are included here.

We resized, recoloured and regrouped these editable symbols from [Excalidraw Libraries](https://github.com/excalidraw/excalidraw-libraries/blob/main/LICENSE) and replaced their labels.

- Youri Tjang, [Software Architecture](https://github.com/excalidraw/excalidraw-libraries/blob/main/libraries/youritjang/software-architecture.excalidrawlib) supplies the phone, image stack and pages.
- Rohan Pithadiya, [System Design Components](https://github.com/excalidraw/excalidraw-libraries/blob/main/libraries/rohanp/system-design.excalidrawlib) supplies object storage, the message and the database.

MIT License

Copyright (c) 2020 Excalidraw

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
