import swaggerJsdoc from 'swagger-jsdoc'

const options: any = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Lifekeeper API',
      version: '1.0.0',
      description:
        'OpenAPI specification for the Lifekeeper personal life administration platform and encrypted document vault.',
    },
    servers: [
      {
        url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        description: 'Lifekeeper API Server',
      },
    ],
  },
  apis: ['./src/app/api/**/*.ts'],
}

let cachedSpec: Record<string, any> | null = null

try {
  cachedSpec = swaggerJsdoc(options) as Record<string, any>
} catch {
  cachedSpec = options.definition as Record<string, any>
}

export default cachedSpec
